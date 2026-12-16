// frontend/src/services/authToken.js
// Attaches the signed-in user's Privy access token to backend requests, so the
// backend can check that the wallet a request acts as really belongs to them.

import { getAccessToken } from '@privy-io/react-auth';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/** Headers with `Authorization: Bearer <token>` when signed in. */
export const authHeaders = async (extra = {}) => {
  let token = null;
  try {
    token = await getAccessToken();
  } catch (err) {
    console.warn('[authToken] Could not get Privy access token:', err?.message || err);
  }
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
};
