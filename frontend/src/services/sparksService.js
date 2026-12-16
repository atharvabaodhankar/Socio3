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

const EMPTY_SPARKS = { balance: 0, totalEarned: 0, totalSpent: 0, welcomeClaimed: false };

// Many components (Wallet, Profile, PostModal, TipModal) ask for the same
// balance at once. Share one request per address, reuse an answer for a few
// seconds, and stop calling the backend for a while after it says 429.
const FRESH_MS = 5000;
const POLL_MS = 60000;
const balanceCache = new Map(); // address -> { data, at, inflight }
const txCache = new Map();      // address -> { data, at, inflight }
let pausedUntil = 0;

const getJson = async (path) => {
  if (Date.now() < pausedUntil) throw new Error('Rate limited: waiting before retrying');
  const res = await fetch(`${SERVER_URL}${path}`);
  if (res.status === 429) {
    const secs = Number(res.headers.get('Retry-After') || res.headers.get('RateLimit-Reset')) || 60;
    pausedUntil = Date.now() + Math.min(Math.max(secs, 10), 900) * 1000;
    throw new Error('Rate limited (429)');
  }
  if (!res.ok) throw new Error(`HTTP error ${res.status}`);
  return res.json();
};

// Return a fresh cached value, join a request already in flight, or start one.
// On failure keep the last good value rather than showing zero.
const cachedFetch = (cache, key, path, parse, fallback, force) => {
  const entry = cache.get(key) || {};
  if (!force && entry.data !== undefined && Date.now() - entry.at < FRESH_MS) return Promise.resolve(entry.data);
  if (entry.inflight) return entry.inflight;
  const inflight = getJson(path)
    .then((raw) => {
      const data = parse(raw);
      cache.set(key, { data, at: Date.now() });
      return data;
    })
    .catch((err) => {
      const prev = cache.get(key) || {};
      cache.set(key, { data: prev.data, at: prev.at || 0 });
      console.warn(`[SparksService] ${path.split('/')[3]} fetch failed:`, err.message);
      return prev.data !== undefined ? prev.data : fallback;
    });
  cache.set(key, { ...entry, inflight });
  return inflight;
};

const parseBalance = (address) => (data) => ({
  address,
  balance: Number(data.balance || 0),
  totalEarned: Number(data.totalEarned || 0),
  totalSpent: Number(data.totalSpent || 0),
  welcomeClaimed: Boolean(data.welcomeClaimed)
});

/**
 * Fetch user's Sparks balance and metadata from backend.
 * Pass { force: true } to skip the short cache (e.g. right after a tip).
 */
export const fetchSparksBalance = async (userAddress, { force = false } = {}) => {
  if (!userAddress) return { ...EMPTY_SPARKS };
  const address = userAddress.toLowerCase().trim();
  return cachedFetch(balanceCache, address, `/api/sparks/balance/${address}`,
    parseBalance(address), { ...EMPTY_SPARKS, address }, force);
};

/**
 * Live Sparks balance for an address, shared by every subscriber:
 * 1. One immediate fetch from the backend.
 * 2. Refetch on 'socio3:sparks_updated' (a tip, claim or purchase here).
 * 3. Firestore onSnapshot for real-time changes.
 * 4. Polling every 60s, only while the tab is visible and Firestore isn't live.
 */
const sparksSubscriptions = new Map(); // address -> { listeners, last, stop }

const startSparksSubscription = (address) => {
  const sub = { listeners: new Set(), last: null, stop: () => {} };
  const emit = (data) => {
    sub.last = data;
    sub.listeners.forEach((fn) => { try { fn(data); } catch (e) { /* listener error */ } });
  };
  const refresh = (force = false) => {
    fetchSparksBalance(address, { force }).then(emit).catch(() => {});
  };

  refresh();

  const handleCustomEvent = () => refresh(true);
  window.addEventListener('socio3:sparks_updated', handleCustomEvent);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') refresh();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  let firestoreLive = false;
  const pollInterval = setInterval(() => {
    if (document.visibilityState === 'visible' && !firestoreLive) refresh();
  }, POLL_MS);

  let unsubscribeFirestore = () => {};
  try {
    unsubscribeFirestore = onSnapshot(doc(db, 'users_sparks', address), (snap) => {
      firestoreLive = true;
      if (!snap.exists()) return;
      const data = parseBalance(address)(snap.data());
      balanceCache.set(address, { data, at: Date.now() });
      emit(data);
    }, () => {
      // Permission/offline error: fall back to REST polling
      firestoreLive = false;
    });
  } catch (err) {
    // Non-fatal
  }

  sub.stop = () => {
    window.removeEventListener('socio3:sparks_updated', handleCustomEvent);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    clearInterval(pollInterval);
    if (typeof unsubscribeFirestore === 'function') unsubscribeFirestore();
  };
  return sub;
};

export const subscribeToSparks = (userAddress, onUpdate) => {
  if (!userAddress) return () => {};
  const address = userAddress.toLowerCase().trim();

  let sub = sparksSubscriptions.get(address);
  if (!sub) {
    sub = startSparksSubscription(address);
    sparksSubscriptions.set(address, sub);
  }
  sub.listeners.add(onUpdate);
  if (sub.last) {
    const last = sub.last;
    Promise.resolve().then(() => { if (sub.listeners.has(onUpdate)) onUpdate(last); });
  }

  return () => {
    sub.listeners.delete(onUpdate);
    if (sub.listeners.size === 0 && sparksSubscriptions.get(address) === sub) {
      sub.stop();
      sparksSubscriptions.delete(address);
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
export const fetchSparksTransactions = async (userAddress, { force = false } = {}) => {
  if (!userAddress) return [];
  const address = userAddress.toLowerCase().trim();
  return cachedFetch(txCache, address, `/api/sparks/transactions/${address}`,
    (data) => (Array.isArray(data) ? data : []), [], force);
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

