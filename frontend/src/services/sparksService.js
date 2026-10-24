// frontend/src/services/sparksService.js
// Client service for Socio3 Sparks (⚡) and PayU UPI integration

import { db } from '../config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/**
 * Fetch user's Sparks balance and metadata from backend
 */
export const fetchSparksBalance = async (userAddress) => {
  if (!userAddress) return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  try {
    const res = await fetch(`${SERVER_URL}/api/sparks/balance/${userAddress.toLowerCase()}`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('[SparksService] fetchSparksBalance error:', err.message);
    return { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };
  }
};

/**
 * Subscribe to real-time updates for a user's Sparks balance via Firestore
 */
export const subscribeToSparks = (userAddress, onUpdate) => {
  if (!userAddress) return () => {};
  try {
    const userDocRef = doc(db, 'users_sparks', userAddress.toLowerCase());
    return onSnapshot(userDocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onUpdate({
          balance: data.balance || 0,
          totalEarned: data.totalEarned || 0,
          totalSpent: data.totalSpent || 0,
          welcomeClaimed: !!data.welcomeClaimed
        });
      } else {
        onUpdate({ balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false });
      }
    }, (error) => {
      console.warn('[SparksService] onSnapshot error:', error.message);
    });
  } catch (err) {
    console.warn('[SparksService] subscribeToSparks setup failed:', err.message);
    return () => {};
  }
};

/**
 * Claim 50 Free Welcome Sparks for new profile
 */
export const claimWelcomeSparks = async (userAddress) => {
  if (!userAddress) throw new Error('User address required');
  const res = await fetch(`${SERVER_URL}/api/sparks/claim-welcome`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userAddress: userAddress.toLowerCase() })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to claim welcome sparks');
  }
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
    headers: { 'Content-Type': 'application/json' },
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
    headers: { 'Content-Type': 'application/json' },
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
  return data;
};

/**
 * Initiate PayU payment session to buy Sparks
 */
export const initiatePayuPayment = async ({
  userAddress,
  sparksCount,
  inrAmount,
  firstname = 'Socio3 User',
  email = 'user@socio3.app',
  phone = '9999999999'
}) => {
  const res = await fetch(`${SERVER_URL}/api/payu/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userAddress: userAddress.toLowerCase(),
      sparksCount,
      inrAmount,
      firstname,
      email,
      phone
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
export const simulatePayuSuccess = async ({ userAddress, sparksCount, inrAmount }) => {
  const res = await fetch(`${SERVER_URL}/api/payu/simulate-success`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userAddress: userAddress.toLowerCase(),
      sparksCount,
      inrAmount
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Simulation failed');
  }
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

