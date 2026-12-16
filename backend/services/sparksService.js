// backend/services/sparksService.js
// Socio3 In-Platform Sparks Ledger Service using Firebase Admin SDK & Atomic Transactions

import { db, FieldValue } from './firebaseAdmin.js';
import { executePayuPayout } from './payuPayouts.js';

/** "rahul.k@okaxis" -> "ra***@okaxis": ledger entries never store a full UPI ID. */
const maskUpi = (upi) => {
  const [name = '', handle = ''] = String(upi).split('@');
  return `${name.slice(0, 2)}***@${handle}`;
};

/**
 * Get user Sparks profile
 */
export const getUserSparks = async (address) => {
  if (!address) return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  const cleanAddr = address.toLowerCase().trim();

  try {
    const docRef = db.collection('users_sparks').doc(cleanAddr);
    const doc = await docRef.get();

    if (!doc.exists) {
      return {
        address: cleanAddr,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false
      };
    }

    const data = doc.data() || {};
    return {
      address: cleanAddr,
      balance: Number(data.balance || 0),
      totalEarned: Number(data.totalEarned || 0),
      totalSpent: Number(data.totalSpent || 0),
      welcomeClaimed: Boolean(data.welcomeClaimed)
    };
  } catch (err) {
    console.error(`[SparksService] getUserSparks error for ${cleanAddr}:`, err.message);
    return {
      address: cleanAddr,
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      welcomeClaimed: false
    };
  }
};

/**
 * Credit Sparks to a user (after PayU payment success or bonus)
 * Ensures transaction idempotency using txnid
 */
export const creditSparks = async ({
  userAddress,
  sparksAmount,
  inrAmount = 0,
  txnid,
  source = 'payu_purchase',
  description = ''
}) => {
  if (!userAddress) throw new Error('Missing userAddress');
  const cleanAddr = userAddress.toLowerCase().trim();
  const amount = parseInt(sparksAmount, 10);

  if (isNaN(amount) || amount <= 0) {
    throw new Error('Sparks amount must be a positive integer');
  }

  const txId = txnid || `TX_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const userRef = db.collection('users_sparks').doc(cleanAddr);
  const txRef = db.collection('spark_transactions').doc(txId);

  return await db.runTransaction(async (transaction) => {
    // Check for replay / duplicate txnid
    const existingTx = await transaction.get(txRef);
    if (existingTx.exists) {
      console.warn(`[SparksService] Duplicate transaction ignored for txnid: ${txId}`);
      const userDoc = await transaction.get(userRef);
      return {
        success: true,
        newBalance: userDoc.exists ? Number(userDoc.data().balance || 0) : 0,
        duplicate: true
      };
    }

    const userDoc = await transaction.get(userRef);
    const currentBalance = userDoc.exists ? Number(userDoc.data().balance || 0) : 0;
    const newBalance = currentBalance + amount;

    transaction.set(userRef, {
      balance: newBalance,
      address: cleanAddr,
      lastUpdated: String(Date.now())
    }, { merge: true });

    transaction.set(txRef, {
      txnid: txId,
      userAddress: cleanAddr,
      type: source,
      sparksAmount: amount,
      inrAmount: parseFloat(inrAmount) || 0,
      description: description || `Purchased ${amount} Sparks via PayU UPI`,
      timestamp: String(Date.now()),
      status: 'success'
    });

    return { success: true, newBalance };
  });
};

/**
 * Settle a PayU payment intent in ONE Firestore transaction.
 *
 * Called by the browser callback, the server-to-server webhook and the
 * reconciliation job. Whichever arrives first credits the Sparks; the others
 * see status 'credited' and do nothing, so a payment is credited exactly once.
 *
 * The Sparks credited and the amount expected always come from the
 * server-side intent created at /api/payu/initiate, never from the request.
 *
 * @param {object} p
 * @param {string} p.txnid
 * @param {'success'|'failure'} p.outcome   verified outcome from PayU
 * @param {number} [p.paidAmount]           amount PayU reports (required for success)
 * @param {string} p.via                    'callback' | 'webhook' | 'reconcile'
 * @param {string} [p.errorMessage]
 * @returns {Promise<{result: string, intent?: object, newBalance?: number}>}
 *   result is one of: unknown_intent, credited, already_credited,
 *   amount_mismatch, failed, ignored
 */
export const settlePaymentIntent = async ({ txnid, outcome, paidAmount, via, errorMessage = '' }) => {
  if (!txnid) throw new Error('Missing txnid');
  const intentRef = db.collection('payment_intents').doc(txnid);
  const txRef = db.collection('spark_transactions').doc(txnid);

  return await db.runTransaction(async (transaction) => {
    const intentDoc = await transaction.get(intentRef);
    if (!intentDoc.exists) {
      return { result: 'unknown_intent' };
    }

    const intent = intentDoc.data();
    if (intent.status === 'credited') {
      return { result: 'already_credited', intent };
    }

    const userRef = db.collection('users_sparks').doc(intent.userAddress);
    const [existingTx, userDoc] = await Promise.all([
      transaction.get(txRef),
      transaction.get(userRef)
    ]);
    const now = String(Date.now());

    if (outcome !== 'success') {
      // Never downgrade a settled intent; only an open one can be marked failed.
      if (intent.status !== 'initiated') {
        return { result: 'ignored', intent };
      }
      transaction.update(intentRef, {
        status: 'failed',
        failedAt: now,
        failedVia: via,
        error: String(errorMessage || 'Payment failed or cancelled').slice(0, 300)
      });
      return { result: 'failed', intent };
    }

    // Ledger entry already exists (credited by an older code path): just close the intent.
    if (existingTx.exists) {
      transaction.update(intentRef, { status: 'credited', creditedAt: now, creditedVia: via });
      return {
        result: 'already_credited',
        intent,
        newBalance: userDoc.exists ? Number(userDoc.data().balance || 0) : 0
      };
    }

    const expected = Number(intent.inrAmount);
    const paid = Number(paidAmount);
    if (!Number.isFinite(paid) || Math.abs(paid - expected) > 0.01) {
      transaction.update(intentRef, {
        status: 'amount_mismatch',
        failedAt: now,
        failedVia: via,
        paidAmount: Number.isFinite(paid) ? paid : null
      });
      return { result: 'amount_mismatch', intent };
    }

    const sparks = parseInt(intent.sparksCount, 10);
    const currentBalance = userDoc.exists ? Number(userDoc.data().balance || 0) : 0;
    const newBalance = currentBalance + sparks;

    transaction.set(userRef, {
      address: intent.userAddress,
      balance: newBalance,
      lastUpdated: now
    }, { merge: true });

    transaction.set(txRef, {
      txnid,
      userAddress: intent.userAddress,
      type: 'payu_upi',
      packId: intent.packId || null,
      sparksAmount: sparks,
      inrAmount: expected,
      description: `Purchased ${sparks} Sparks via PayU UPI`,
      timestamp: now,
      status: 'success'
    });

    transaction.update(intentRef, { status: 'credited', creditedAt: now, creditedVia: via });

    return { result: 'credited', intent, newBalance };
  });
};

/**
 * Claim 50 Free Welcome Sparks for new users
 * Atomic single-claim enforcement per user
 */
export const claimWelcomeSparks = async (userAddress) => {
  if (!userAddress) throw new Error('Missing userAddress');
  const cleanAddr = userAddress.toLowerCase().trim();
  const welcomeAmount = 50;

  const userRef = db.collection('users_sparks').doc(cleanAddr);
  const txId = `WELCOME_${cleanAddr.substring(0, 10)}_${Date.now()}`;
  const txRef = db.collection('spark_transactions').doc(txId);

  return await db.runTransaction(async (transaction) => {
    const userDoc = await transaction.get(userRef);

    if (userDoc.exists && userDoc.data().welcomeClaimed) {
      return {
        success: false,
        error: 'Welcome Sparks already claimed',
        balance: Number(userDoc.data().balance || 0)
      };
    }

    const currentBalance = userDoc.exists ? Number(userDoc.data().balance || 0) : 0;
    const newBalance = currentBalance + welcomeAmount;

    transaction.set(userRef, {
      address: cleanAddr,
      balance: newBalance,
      welcomeClaimed: true,
      lastUpdated: String(Date.now())
    }, { merge: true });

    transaction.set(txRef, {
      txnid: txId,
      userAddress: cleanAddr,
      type: 'welcome_gift',
      sparksAmount: welcomeAmount,
      inrAmount: 0,
      description: 'Welcome Gift: 50 Free Sparks',
      timestamp: String(Date.now()),
      status: 'success'
    });

    return { success: true, balance: newBalance, welcomeAmount };
  });
};

/**
 * Transfer Sparks from fan to creator (Instant off-chain tip with zero gas)
 * Atomic double-spend prevention: sender and receiver balances updated in same transaction
 */
export const tipCreatorWithSparks = async ({
  fromAddress,
  toAddress,
  amount,
  postId = null,
  message = '',
  fromName = '',
  toName = ''
}) => {
  if (!fromAddress || !toAddress) {
    throw new Error('Both fromAddress and toAddress are required');
  }

  const senderAddr = fromAddress.toLowerCase().trim();
  const receiverAddr = toAddress.toLowerCase().trim();
  const tipAmount = parseInt(amount, 10);

  if (isNaN(tipAmount) || tipAmount <= 0) {
    throw new Error('Tip amount must be a positive integer');
  }

  if (senderAddr === receiverAddr) {
    throw new Error('Cannot tip yourself');
  }

  const senderRef = db.collection('users_sparks').doc(senderAddr);
  const receiverRef = db.collection('users_sparks').doc(receiverAddr);
  const txId = `TIP_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const txRef = db.collection('spark_transactions').doc(txId);
  const notifId = `NOTIF_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const notifRef = db.collection('notifications').doc(notifId);

  const result = await db.runTransaction(async (transaction) => {
    const senderDoc = await transaction.get(senderRef);
    const receiverDoc = await transaction.get(receiverRef);

    const senderBalance = senderDoc.exists ? Number(senderDoc.data().balance || 0) : 0;
    if (senderBalance < tipAmount) {
      throw new Error(`Insufficient Sparks. You have ${senderBalance} Sparks, but need ${tipAmount} Sparks.`);
    }

    const receiverBalance = receiverDoc.exists ? Number(receiverDoc.data().balance || 0) : 0;
    const newSenderBal = senderBalance - tipAmount;
    const newReceiverBal = receiverBalance + tipAmount;

    const senderSpent = (senderDoc.exists ? Number(senderDoc.data().totalSpent || 0) : 0) + tipAmount;
    const receiverEarned = (receiverDoc.exists ? Number(receiverDoc.data().totalEarned || 0) : 0) + tipAmount;

    // Deduct from sender
    transaction.set(senderRef, {
      address: senderAddr,
      balance: newSenderBal,
      totalSpent: senderSpent,
      lastUpdated: String(Date.now())
    }, { merge: true });

    // Credit to receiver
    transaction.set(receiverRef, {
      address: receiverAddr,
      balance: newReceiverBal,
      totalEarned: receiverEarned,
      lastUpdated: String(Date.now())
    }, { merge: true });

    // Log transaction
    transaction.set(txRef, {
      txnid: txId,
      fromAddress: senderAddr,
      toAddress: receiverAddr,
      sparksAmount: tipAmount,
      type: 'tip',
      description: `Tip of ${tipAmount} Sparks to ${toName || receiverAddr.substring(0, 8)}`,
      postId: postId ? String(postId) : '',
      message: message || '',
      fromName: fromName || '',
      toName: toName || '',
      timestamp: String(Date.now()),
      status: 'success'
    });

    // Notify creator
    transaction.set(notifRef, {
      userId: receiverAddr,
      type: 'tip',
      title: 'Received Sparks Tip',
      message: `${fromName || senderAddr.substring(0, 6)} tipped you ${tipAmount} Sparks! ${message ? `"${message}"` : ''}`,
      fromAddress: senderAddr,
      sparksAmount: tipAmount,
      postId: postId ? String(postId) : '',
      timestamp: String(Date.now()),
      read: false
    });

    return {
      success: true,
      senderBalance: newSenderBal,
      receiverBalance: newReceiverBal,
      tipAmount,
      txId
    };
  });

  return result;
};

/**
 * Creator requests withdrawal of Sparks to their UPI ID
 * Rate: 100 Sparks = ₹50 (1 Spark = ₹0.50)
 * Payout safety: If payout execution fails, deducted Sparks are refunded automatically.
 */
export const requestWithdrawalToUpi = async ({
  userAddress,
  sparksAmount,
  upiId,
  userName = ''
}) => {
  if (!userAddress) throw new Error('Missing userAddress');
  const cleanAddr = userAddress.toLowerCase().trim();
  const amountToWithdraw = parseInt(sparksAmount, 10);

  if (isNaN(amountToWithdraw) || amountToWithdraw < 100) {
    throw new Error('Minimum withdrawal amount is 100 Sparks (₹50)');
  }

  const cleanUpi = (upiId || '').trim();
  if (!cleanUpi.includes('@')) {
    throw new Error('Invalid UPI ID format (e.g. name@bank)');
  }

  const userRef = db.collection('users_sparks').doc(cleanAddr);
  const inrPayout = (amountToWithdraw * 0.50).toFixed(2);
  const withdrawId = `WD_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const withdrawRef = db.collection('spark_withdrawals').doc(withdrawId);
  const txRef = db.collection('spark_transactions').doc(withdrawId);

  // Step 1: Atomically verify balance and deduct Sparks
  const deductionResult = await db.runTransaction(async (transaction) => {
    const userDoc = await transaction.get(userRef);
    const currentBalance = userDoc.exists ? Number(userDoc.data().balance || 0) : 0;

    if (currentBalance < amountToWithdraw) {
      throw new Error(`Insufficient Sparks. You have ${currentBalance} Sparks, but requested ${amountToWithdraw} Sparks.`);
    }

    const remainingBalance = currentBalance - amountToWithdraw;

    transaction.set(userRef, {
      balance: remainingBalance,
      lastUpdated: String(Date.now())
    }, { merge: true });

    transaction.set(withdrawRef, {
      withdrawId,
      userAddress: cleanAddr,
      userName: userName || cleanAddr.substring(0, 8),
      sparksAmount: amountToWithdraw,
      inrAmount: parseFloat(inrPayout),
      upiId: cleanUpi,
      status: 'processing',
      createdAt: String(Date.now())
    });

    return { remainingBalance };
  });

  // Step 2: Attempt PayU Payout execution
  let payoutResult;
  try {
    payoutResult = await executePayuPayout({
      amount: inrPayout,
      upiId: cleanUpi,
      merchantRefId: withdrawId,
      userName
    });
  } catch (payoutErr) {
    // Unexpected error: we can't tell whether anything was sent, so don't refund.
    payoutResult = { success: false, definitive: false, error: payoutErr.message };
  }

  // Step 3a: Outcome unknown (timeout / PayU 5xx): money may have moved.
  // Keep the Sparks deducted and flag for review instead of refunding,
  // otherwise the creator could get paid AND refunded.
  if (!payoutResult.success && payoutResult.definitive === false) {
    console.error(`[SparksService] Payout outcome unknown for ${withdrawId}; holding for review.`);
    await db.runTransaction(async (transaction) => {
      transaction.update(withdrawRef, {
        status: 'pending_review',
        error: payoutResult.error || 'Payout outcome unknown',
        updatedAt: String(Date.now())
      });
      transaction.set(txRef, {
        txnid: withdrawId,
        userAddress: cleanAddr,
        type: 'withdrawal',
        sparksAmount: -amountToWithdraw,
        inrAmount: parseFloat(inrPayout),
        description: `UPI payout of ₹${inrPayout} to ${maskUpi(cleanUpi)} is being confirmed`,
        timestamp: String(Date.now()),
        status: 'processing',
        utr: null
      });
    });

    return {
      success: true,
      withdrawId,
      remainingBalance: deductionResult.remainingBalance,
      inrAmount: inrPayout,
      upiId: cleanUpi,
      status: 'processing',
      utr: null,
      message: 'Your payout is being confirmed with the bank. This can take a few hours.'
    };
  }

  // Step 3b: Definitive failure: nothing was sent, refund atomically.
  if (!payoutResult.success) {
    console.error(`[SparksService] Payout failed for ${withdrawId}. Refunding ${amountToWithdraw} Sparks...`);

    await db.runTransaction(async (transaction) => {
      const userDoc = await transaction.get(userRef);
      const restoredBal = (userDoc.exists ? Number(userDoc.data().balance || 0) : 0) + amountToWithdraw;

      transaction.set(userRef, {
        balance: restoredBal,
        lastUpdated: String(Date.now())
      }, { merge: true });

      transaction.update(withdrawRef, {
        status: 'failed',
        error: payoutResult.error || 'Payout execution failed',
        failedAt: String(Date.now())
      });

      transaction.set(txRef, {
        txnid: `REFUND_${withdrawId}`,
        userAddress: cleanAddr,
        type: 'withdrawal_refund',
        sparksAmount: amountToWithdraw,
        inrAmount: parseFloat(inrPayout),
        description: `Refund for failed withdrawal: ${payoutResult.error || 'Payout rejected'}`,
        timestamp: String(Date.now()),
        status: 'refunded'
      });
    });

    throw new Error(`Payout failed: ${payoutResult.error || 'Payment gateway disbursal failed'}. Your Sparks have been refunded.`);
  }

  // Step 4: PayU accepted the payout. 'completed' only when PayU confirmed it
  // with a bank reference; otherwise 'processing' until confirmed.
  const finalStatus = payoutResult.status === 'completed' ? 'completed' : 'processing';
  const utr = payoutResult.utr || null;

  await db.runTransaction(async (transaction) => {
    transaction.update(withdrawRef, {
      status: finalStatus,
      utr,
      payoutId: payoutResult.payoutId || null,
      ...(finalStatus === 'completed' ? { completedAt: String(Date.now()) } : { acceptedAt: String(Date.now()) })
    });

    transaction.set(txRef, {
      txnid: withdrawId,
      userAddress: cleanAddr,
      type: 'withdrawal',
      sparksAmount: -amountToWithdraw,
      inrAmount: parseFloat(inrPayout),
      description: `UPI Payout of ₹${inrPayout} to ${maskUpi(cleanUpi)}`,
      timestamp: String(Date.now()),
      status: finalStatus,
      utr
    });
  });

  return {
    success: true,
    withdrawId,
    remainingBalance: deductionResult.remainingBalance,
    inrAmount: inrPayout,
    upiId: cleanUpi,
    status: finalStatus,
    utr
  };
};

/**
 * Fetch recent spark transactions for a user
 */
export const getUserSparksTransactions = async (address) => {
  if (!address) return [];
  const cleanAddr = address.toLowerCase().trim();

  try {
    const [userTxs, fromTxs, toTxs] = await Promise.all([
      db.collection('spark_transactions')
        .where('userAddress', '==', cleanAddr)
        .limit(30)
        .get(),
      db.collection('spark_transactions')
        .where('fromAddress', '==', cleanAddr)
        .limit(30)
        .get(),
      db.collection('spark_transactions')
        .where('toAddress', '==', cleanAddr)
        .limit(30)
        .get(),
    ]);

    const txMap = new Map();
    const addDocs = (snapshot) => {
      snapshot.forEach((doc) => {
        if (!txMap.has(doc.id)) {
          txMap.set(doc.id, { id: doc.id, ...doc.data() });
        }
      });
    };

    addDocs(userTxs);
    addDocs(fromTxs);
    addDocs(toTxs);

    const items = Array.from(txMap.values());
    return items.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  } catch (err) {
    console.warn('[SparksService] getUserSparksTransactions error:', err.message);
    return [];
  }
};

/**
 * Fetch top supporters / patrons for a creator based on tips received in Sparks.
 */
export const getTopSupporters = async (creatorAddress) => {
  if (!creatorAddress) return [];
  const cleanAddr = creatorAddress.toLowerCase().trim();

  try {
    const snapshot = await db.collection('spark_transactions')
      .where('toAddress', '==', cleanAddr)
      .limit(100)
      .get();

    const supporterMap = {};

    snapshot.forEach((doc) => {
      const tx = doc.data() || {};
      const sender = (tx.fromAddress || tx.from || '').toLowerCase().trim();
      if (!sender || sender === cleanAddr) return;

      if (tx.status && tx.status !== 'success' && tx.status !== 'completed') return;
      if (tx.type && tx.type !== 'tip') return;

      const amount = Math.abs(Number(tx.sparksAmount) || 0);
      if (amount <= 0) return;

      if (!supporterMap[sender]) {
        supporterMap[sender] = {
          address: sender,
          name: tx.fromName?.trim() || `${sender.slice(0, 6)}...${sender.slice(-4)}`,
          totalSparks: 0,
          tipCount: 0,
          lastTippedAt: Number(tx.timestamp || 0)
        };
      }

      supporterMap[sender].totalSparks += amount;
      supporterMap[sender].tipCount += 1;
      const txTime = Number(tx.timestamp || 0);
      if (txTime > supporterMap[sender].lastTippedAt) {
        supporterMap[sender].lastTippedAt = txTime;
      }
      if (tx.fromName && tx.fromName.trim() && (supporterMap[sender].name.includes('...') || !supporterMap[sender].name)) {
        supporterMap[sender].name = tx.fromName.trim();
      }
    });

    const sorted = Object.values(supporterMap)
      .sort((a, b) => {
        if (b.totalSparks !== a.totalSparks) return b.totalSparks - a.totalSparks;
        return b.lastTippedAt - a.lastTippedAt;
      })
      .slice(0, 5);

    return sorted.map((supporter, idx) => {
      let tier = 'Patron';
      let rankLabel = `#${idx + 1}`;
      if (idx === 0) {
        tier = 'Gold';
        rankLabel = '1st Gold';
      } else if (idx === 1) {
        tier = 'Silver';
        rankLabel = '2nd Silver';
      } else if (idx === 2) {
        tier = 'Bronze';
        rankLabel = '3rd Bronze';
      }

      return {
        ...supporter,
        rank: idx + 1,
        tier,
        rankLabel
      };
    });
  } catch (err) {
    console.error('[SparksService] Error fetching top supporters:', err.message);
    return [];
  }
};
