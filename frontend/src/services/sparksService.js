// frontend/src/services/sparksService.js
// Client service for Socio3 Sparks in-app economy and PayU UPI integration

import { db } from '../config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { authHeaders } from './authToken';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/**
 * Global event dispatcher to keep all open components (Navbar, Wallet, TipModal, Profile)
 * instantly synchronized when Sparks balance changes anywhere in the app.
 */
export const notifySparksUpdated = (data = {}) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('socio3:sparks_updated', { detail: data }));
  }
};

/**
 * Fetch user's Sparks balance and metadata from backend
 */
export const fetchSparksBalance = async (userAddress) => {
  if (!userAddress) return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  try {
    const res = await fetch(`${SERVER_URL}/api/sparks/balance/${userAddress.toLowerCase()}`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const data = await res.json();
    return {
      address: userAddress.toLowerCase(),
      balance: Number(data.balance || 0),
      totalEarned: Number(data.totalEarned || 0),
      totalSpent: Number(data.totalSpent || 0),
      welcomeClaimed: Boolean(data.welcomeClaimed)
    };
  } catch (err) {
    console.warn('[SparksService] fetchSparksBalance error:', err.message);
    return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  }
};

/**
 * Resilient multi-tier subscription to a user's Sparks balance:
 * 1. Immediate fetch from backend REST endpoint.
 * 2. Instant client-side custom event listener ('socio3:sparks_updated').
 * 3. Firestore onSnapshot real-time listener (when available).
 * 4. Periodic polling (every 15s when tab is active) to catch background payments.
 */
export const subscribeToSparks = (userAddress, onUpdate) => {
  if (!userAddress) return () => {};

  const cleanAddr = userAddress.toLowerCase().trim();
  let isMounted = true;

  // 1. Immediate fetch
  fetchSparksBalance(cleanAddr).then((data) => {
    if (isMounted) onUpdate(data);
  }).catch(() => {});

  // 2. Custom event listener for instant local sync
  const handleCustomEvent = (e) => {
    fetchSparksBalance(cleanAddr).then((data) => {
      if (isMounted) onUpdate(data);
    }).catch(() => {});
  };
  window.addEventListener('socio3:sparks_updated', handleCustomEvent);

  // 3. Tab visibility listener
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      fetchSparksBalance(cleanAddr).then((data) => {
        if (isMounted) onUpdate(data);
      }).catch(() => {});
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // 4. Polling fallback every 15s
  const pollInterval = setInterval(() => {
    if (document.visibilityState === 'visible') {
      fetchSparksBalance(cleanAddr).then((data) => {
        if (isMounted) onUpdate(data);
      }).catch(() => {});
    }
  }, 15000);

  // 5. Firestore real-time listener if available
  let unsubscribeFirestore = () => {};
  try {
    const userDocRef = doc(db, 'users_sparks', cleanAddr);
    unsubscribeFirestore = onSnapshot(userDocRef, (snap) => {
      if (!isMounted) return;
      if (snap.exists()) {
        const data = snap.data();
        onUpdate({
          address: cleanAddr,
          balance: Number(data.balance || 0),
          totalEarned: Number(data.totalEarned || 0),
          totalSpent: Number(data.totalSpent || 0),
          welcomeClaimed: Boolean(data.welcomeClaimed)
        });
      }
    }, (error) => {
      // Non-fatal permission/offline error; REST poll continues
    });
  } catch (err) {
    // Non-fatal
  }

  // Cleanup
  return () => {
    isMounted = false;
    window.removeEventListener('socio3:sparks_updated', handleCustomEvent);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    clearInterval(pollInterval);
    if (typeof unsubscribeFirestore === 'function') {
      unsubscribeFirestore();
    }
  };
};

/**
 * Claim 50 Free Welcome Sparks for new profile
 */
export const claimWelcomeSparks = async (userAddress) => {
  if (!userAddress) throw new Error('User address required');
  const res = await fetch(`${SERVER_URL}/api/sparks/claim-welcome`, {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ userAddress: userAddress.toLowerCase() })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to claim welcome sparks');
  }

  notifySparksUpdated({ address: userAddress, newBalance: data.balance });
  return data;
};

/**
 * Tip a creator with Sparks (off-chain instant micro-transaction with 0 gas)
 */
export const tipWithSparks = async ({
  fromAddress,
  toAddress,
  amount,
  postId = null,
  message = '',
  fromName = '',
  toName = ''
}) => {
  if (!fromAddress || !toAddress || !amount) {
    throw new Error('Missing tip parameters');
  }

  const res = await fetch(`${SERVER_URL}/api/sparks/tip`, {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      fromAddress: fromAddress.toLowerCase(),
      toAddress: toAddress.toLowerCase(),
      amount: parseInt(amount, 10),
      postId,
      message,
      fromName,
      toName
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to tip with Sparks');
  }

  notifySparksUpdated({ fromAddress, toAddress, newBalance: data.senderBalance });
  return data;
};

/**
 * Request creator withdrawal of Sparks to UPI ID
 */
export const requestWithdrawalToUpi = async ({
  userAddress,
  sparksAmount,
  upiId,
  userName = ''
}) => {
  const res = await fetch(`${SERVER_URL}/api/sparks/withdraw`, {
    method: 'POST',
    headers: await authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      userAddress: userAddress.toLowerCase(),
      sparksAmount: parseInt(sparksAmount, 10),
      upiId: upiId.trim(),
      userName
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Withdrawal request failed');
  }

  notifySparksUpdated({ address: userAddress, newBalance: data.remainingBalance });
  return data;
};

/**
 * Initiate PayU payment session to buy Sparks
 */
export const initiatePayuPayment = async ({
  userAddress,
  packId,
  sparksCount,
  inrAmount,
  firstname = 'Socio3 User',
  email = 'user@socio3.app',
  phone = '9999999999'
}) => {
  const clientOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const res = await fetch(`${SERVER_URL}/api/payu/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userAddress: userAddress.toLowerCase(),
      packId,
      sparksCount,
      inrAmount,
      firstname,
      email,
      phone,
      origin: clientOrigin
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to initiate PayU payment');
  }
  return data;
};

/**
 * Simulate PayU payment success in sandbox mode (instant credit for testing)
 */
export const simulatePayuSuccess = async ({ userAddress, packId, sparksCount, inrAmount }) => {
  const res = await fetch(`${SERVER_URL}/api/payu/simulate-success`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userAddress: userAddress.toLowerCase(),
      packId,
      sparksCount,
      inrAmount
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Simulation failed');
  }

  notifySparksUpdated({ address: userAddress, newBalance: data.newBalance });
  return data;
};

/**
 * Fetch Sparks transaction history for a user
 */
export const fetchSparksTransactions = async (userAddress) => {
  if (!userAddress) return [];
  try {
    const res = await fetch(`${SERVER_URL}/api/sparks/transactions/${userAddress.toLowerCase()}`);
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.warn('[SparksService] fetchSparksTransactions error:', err.message);
    return [];
  }
};

/**
 * Fetch Top Supporters / Patrons for a creator from backend
 */
export const fetchTopSupporters = async (creatorAddress) => {
  if (!creatorAddress) return [];
  try {
    const res = await fetch(`${SERVER_URL}/api/sparks/top-supporters/${creatorAddress.toLowerCase()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.supporters || [];
  } catch (err) {
    console.warn('[SparksService] fetchTopSupporters error:', err.message);
    return [];
  }
};

