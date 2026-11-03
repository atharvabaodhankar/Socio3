import { executePayuPayout } from './payuPayouts.js';
// backend/services/sparksService.js
// Socio3 In-Platform Sparks Ledger Service

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'socio3-3c5a3';
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

/**
 * Helper to fetch a Firestore document and parse primitive values
 */
const getDocument = async (collectionName, docId) => {
  try {
    const url = `${FIRESTORE_BASE_URL}/${collectionName}/${encodeURIComponent(docId)}`;
    const res = await fetch(url);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Firestore GET error: ${res.status}`);

    const json = await res.json();
    return parseFirestoreDoc(json);
  } catch (err) {
    console.error(`[SparksService] getDocument error for ${collectionName}/${docId}:`, err.message);
    return null;
  }
};

/**
 * Convert Firestore JSON fields into standard JS object
 */
const parseFirestoreDoc = (doc) => {
  if (!doc || !doc.fields) return null;
  const result = {};
  for (const [key, value] of Object.entries(doc.fields)) {
    if (value.stringValue !== undefined) result[key] = value.stringValue;
    else if (value.integerValue !== undefined) result[key] = parseInt(value.integerValue, 10);
    else if (value.doubleValue !== undefined) result[key] = parseFloat(value.doubleValue);
    else if (value.booleanValue !== undefined) result[key] = value.booleanValue;
    else if (value.timestampValue !== undefined) result[key] = value.timestampValue;
    else if (value.arrayValue !== undefined) {
      result[key] = (value.arrayValue.values || []).map(v => 
        v.stringValue ?? v.integerValue ?? v.doubleValue ?? v.booleanValue
      );
    }
  }
  return result;
};

/**
 * Patch document in Firestore
 */
const patchDocument = async (collectionName, docId, data) => {
  const url = `${FIRESTORE_BASE_URL}/${collectionName}/${encodeURIComponent(docId)}`;
  const fields = {};

  for (const [key, val] of Object.entries(data)) {
    if (typeof val === 'string') fields[key] = { stringValue: val };
    else if (typeof val === 'number') {
      if (Number.isInteger(val)) fields[key] = { integerValue: String(val) };
      else fields[key] = { doubleValue: val };
    }
    else if (typeof val === 'boolean') fields[key] = { booleanValue: val };
    else if (val === null || val === undefined) continue;
  }

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore PATCH error (${res.status}): ${errText}`);
  }

  return true;
};

/**
 * Create a new document in Firestore with auto or explicit ID
 */
const createDocument = async (collectionName, docId, data) => {
  const url = docId 
    ? `${FIRESTORE_BASE_URL}/${collectionName}?documentId=${encodeURIComponent(docId)}`
    : `${FIRESTORE_BASE_URL}/${collectionName}`;

  const fields = {};
  for (const [key, val] of Object.entries(data)) {
    if (typeof val === 'string') fields[key] = { stringValue: val };
    else if (typeof val === 'number') {
      if (Number.isInteger(val)) fields[key] = { integerValue: String(val) };
      else fields[key] = { doubleValue: val };
    }
    else if (typeof val === 'boolean') fields[key] = { booleanValue: val };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore POST error (${res.status}): ${errText}`);
  }

  return true;
};

/**
 * Get user Sparks profile
 */
export const getUserSparks = async (address) => {
  if (!address) return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  const cleanAddr = address.toLowerCase().trim();
  const doc = await getDocument('users_sparks', cleanAddr);

  if (!doc) {
    return {
      address: cleanAddr,
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      welcomeClaimed: false
    };
  }

  return {
    address: cleanAddr,
    balance: doc.balance || 0,
    totalEarned: doc.totalEarned || 0,
    totalSpent: doc.totalSpent || 0,
    welcomeClaimed: !!doc.welcomeClaimed
  };
};

/**
 * Credit Sparks to a user (after PayU payment success or bonus)
 */
export const creditSparks = async ({
  userAddress,
  sparksAmount,
  inrAmount = 0,
  txnid,
  source = 'payu_purchase',
  description = ''
}) => {
  const cleanAddr = userAddress.toLowerCase().trim();
  const current = await getUserSparks(cleanAddr);

  const newBalance = (current.balance || 0) + Number(sparksAmount);

  await patchDocument('users_sparks', cleanAddr, {
    balance: newBalance,
    lastUpdated: String(Date.now())
  });

  // Log transaction
  const txId = txnid || `TX_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  await createDocument('spark_transactions', txId, {
    txnid: txId,
    userAddress: cleanAddr,
    type: source,
    sparksAmount: Number(sparksAmount),
    inrAmount: Number(inrAmount),
    description: description || `Purchased ${sparksAmount} Sparks via PayU UPI`,
    timestamp: String(Date.now()),
    status: 'success'
  });

  return { success: true, newBalance };
};

/**
 * Claim 50 Free Welcome Sparks for new users
 */
export const claimWelcomeSparks = async (userAddress) => {
  const cleanAddr = userAddress.toLowerCase().trim();
  const current = await getUserSparks(cleanAddr);

  if (current.welcomeClaimed) {
    return { success: false, error: 'Welcome Sparks already claimed', balance: current.balance };
  }

  const welcomeAmount = 50;
  const newBalance = (current.balance || 0) + welcomeAmount;

  await patchDocument('users_sparks', cleanAddr, {
    balance: newBalance,
    welcomeClaimed: true,
    lastUpdated: String(Date.now())
  });

  // Log bonus transaction
  const txId = `WELCOME_${cleanAddr.substring(0, 10)}_${Date.now()}`;
  await createDocument('spark_transactions', txId, {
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
};

/**
 * Transfer Sparks from fan to creator (Instant off-chain tip with zero gas)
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
  const senderAddr = fromAddress.toLowerCase().trim();
  const receiverAddr = toAddress.toLowerCase().trim();
  const tipAmount = parseInt(amount, 10);

  if (tipAmount <= 0) {
    throw new Error('Invalid tip amount');
  }
  if (senderAddr === receiverAddr) {
    throw new Error('Cannot tip yourself');
  }

  const senderSparks = await getUserSparks(senderAddr);
  if (senderSparks.balance < tipAmount) {
    throw new Error(`Insufficient Sparks. You have ${senderSparks.balance} Sparks, but need ${tipAmount} Sparks.`);
  }

  const receiverSparks = await getUserSparks(receiverAddr);

  // Deduct from sender
  const newSenderBal = senderSparks.balance - tipAmount;
  await patchDocument('users_sparks', senderAddr, {
    balance: newSenderBal,
    totalSpent: (senderSparks.totalSpent || 0) + tipAmount,
    lastUpdated: String(Date.now())
  });

  // Credit to receiver
  const newReceiverBal = receiverSparks.balance + tipAmount;
  await patchDocument('users_sparks', receiverAddr, {
    balance: newReceiverBal,
    totalEarned: (receiverSparks.totalEarned || 0) + tipAmount,
    lastUpdated: String(Date.now())
  });

  // Log spark transaction
  const txId = `TIP_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  await createDocument('spark_transactions', txId, {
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

  // Also create a Firestore notification for the creator
  try {
    const notifId = `NOTIF_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await createDocument('notifications', notifId, {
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
  } catch (notifErr) {
    console.warn('[SparksService] Notification creation non-fatal error:', notifErr.message);
  }

  return {
    success: true,
    senderBalance: newSenderBal,
    receiverBalance: newReceiverBal,
    tipAmount,
    txId
  };
};

/**
 * Creator requests withdrawal of Sparks to their UPI ID
 * Rate: 100 Sparks = ₹50 (1 Spark = ₹0.50)
 */
export const requestWithdrawalToUpi = async ({
  userAddress,
  sparksAmount,
  upiId,
  userName = ''
}) => {
  const cleanAddr = userAddress.toLowerCase().trim();
  const amountToWithdraw = parseInt(sparksAmount, 10);

  if (amountToWithdraw < 100) {
    throw new Error('Minimum withdrawal amount is 100 Sparks (₹50)');
  }

  const cleanUpi = upiId.trim();
  if (!cleanUpi.includes('@')) {
    throw new Error('Invalid UPI ID format (e.g. name@bank)');
  }

  const user = await getUserSparks(cleanAddr);
  if (user.balance < amountToWithdraw) {
    throw new Error(`Insufficient Sparks. You have ${user.balance} Sparks, but requested ${amountToWithdraw} Sparks.`);
  }

  // Deduct Sparks from creator balance
  const newBalance = user.balance - amountToWithdraw;
  await patchDocument('users_sparks', cleanAddr, {
    balance: newBalance,
    lastUpdated: String(Date.now())
  });

  // Conversion: 1 Spark = ₹0.50
  const inrPayout = (amountToWithdraw * 0.50).toFixed(2);
  const withdrawId = `WD_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // Option B: Automated PayU Payout Execution directly to Creator UPI ID
  const payoutResult = await executePayuPayout({
    amount: inrPayout,
    upiId: cleanUpi,
    merchantRefId: withdrawId,
    userName
  });

  const finalStatus = payoutResult.status || 'completed';
  const utr = payoutResult.utr;

  // Create completed withdrawal record in Firestore
  await createDocument('spark_withdrawals', withdrawId, {
    withdrawId,
    userAddress: cleanAddr,
    userName: userName || cleanAddr.substring(0, 8),
    sparksAmount: amountToWithdraw,
    inrAmount: parseFloat(inrPayout),
    upiId: cleanUpi,
    status: finalStatus,
    utr: utr || null,
    payoutId: payoutResult.payoutId || null,
    createdAt: String(Date.now()),
    completedAt: String(Date.now())
  });

  // Log in user's transactions
  await createDocument('spark_transactions', withdrawId, {
    txnid: withdrawId,
    userAddress: cleanAddr,
    type: 'withdrawal',
    sparksAmount: -amountToWithdraw,
    inrAmount: parseFloat(inrPayout),
    description: `Instant UPI Payout of ₹${inrPayout} to ${cleanUpi}`,
    timestamp: String(Date.now()),
    status: finalStatus,
    utr: utr || null,
    upiId: cleanUpi
  });

  return {
    success: true,
    withdrawId,
    remainingBalance: newBalance,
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
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents:runQuery`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'spark_transactions' }],
          where: {
            compositeFilter: {
              op: 'OR',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'userAddress' },
                    op: 'EQUAL',
                    value: { stringValue: cleanAddr }
                  }
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'fromAddress' },
                    op: 'EQUAL',
                    value: { stringValue: cleanAddr }
                  }
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'toAddress' },
                    op: 'EQUAL',
                    value: { stringValue: cleanAddr }
                  }
                }
              ]
            }
          },
          limit: 30
        }
      })
    });

    if (!res.ok) {
      // Fallback query single filter
      const fallbackRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'spark_transactions' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'userAddress' },
                op: 'EQUAL',
                value: { stringValue: cleanAddr }
              }
            },
            limit: 30
          }
        })
      });
      if (!fallbackRes.ok) return [];
      const fJson = await fallbackRes.json();
      return (fJson || []).map(e => parseFirestoreDoc(e.document)).filter(Boolean);
    }

    const json = await res.json();
    const items = (json || []).map(entry => parseFirestoreDoc(entry.document)).filter(Boolean);
    return items.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  } catch (err) {
    console.warn('[SparksService] getUserSparksTransactions error:', err.message);
    return [];
  }
};

/**
 * Fetch top supporters / patrons for a creator based on tips received in Sparks.
 * Queries Firestore spark_transactions where toAddress == creatorAddress,
 * aggregates total Sparks per supporter address, and returns top 3 to 5 supporters with rank (Gold, Silver, Bronze).
 */
export const getTopSupporters = async (creatorAddress) => {
  if (!creatorAddress) return [];
  const cleanAddr = creatorAddress.toLowerCase().trim();

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents:runQuery`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'spark_transactions' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'toAddress' },
              op: 'EQUAL',
              value: { stringValue: cleanAddr }
            }
          },
          limit: 100
        }
      })
    });

    let transactions = [];
    if (res.ok) {
      const json = await res.json();
      transactions = (json || [])
        .map(entry => parseFirestoreDoc(entry?.document))
        .filter(Boolean);
    } else {
      console.warn(`[SparksService] getTopSupporters structuredQuery failed (${res.status}), trying collection fallback...`);
      const fallbackUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/spark_transactions?pageSize=100`;
      const fallbackRes = await fetch(fallbackUrl);
      if (fallbackRes.ok) {
        const fallbackJson = await fallbackRes.json();
        const docs = (fallbackJson.documents || []).map(doc => parseFirestoreDoc(doc)).filter(Boolean);
        transactions = docs.filter(tx => (tx.toAddress || tx.to || '').toLowerCase().trim() === cleanAddr);
      }
    }

    // Aggregate by fromAddress for tips received
    const supporterMap = {};
    for (const tx of transactions) {
      // Must not be self-tip
      const sender = (tx.fromAddress || tx.from || '').toLowerCase().trim();
      if (!sender || sender === cleanAddr) continue;

      // Filter out non-successful or non-tip transactions
      if (tx.status && tx.status !== 'success' && tx.status !== 'completed') continue;
      if (tx.type && tx.type !== 'tip') continue;

      const amount = Math.abs(Number(tx.sparksAmount) || 0);
      if (amount <= 0) continue;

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
    }

    // Sort supporters by totalSparks descending, secondary sort by recency
    const sorted = Object.values(supporterMap)
      .sort((a, b) => {
        if (b.totalSparks !== a.totalSparks) return b.totalSparks - a.totalSparks;
        return b.lastTippedAt - a.lastTippedAt;
      })
      .slice(0, 5);

    // Assign rank and tier: Gold (1), Silver (2), Bronze (3), Patron (4, 5)
    const ranked = sorted.map((supporter, idx) => {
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

    return ranked;
  } catch (err) {
    console.error('[SparksService] Error fetching top supporters:', err.message);
    return [];
  }
};


