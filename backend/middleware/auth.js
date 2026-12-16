// backend/middleware/auth.js
// Privy access-token verification and wallet ownership checks.
//
// A request "acts as" the wallet in body.fromAddress / body.userAddress.
// That wallet must belong to the signed-in Privy user: one of their linked
// wallets, or the ERC-4337 smart account the apps derive from one of them.
//
// Env:
//   PRIVY_APP_ID, PRIVY_APP_SECRET  required to verify tokens. Without them,
//                                   tokens are rejected (fail closed), except
//                                   under NODE_ENV=test where unsigned mock
//                                   tokens are decoded for the test suite.
//   REQUIRE_AUTH=true               requests without a token are rejected.
//                                   While false, tokenless requests still pass
//                                   (migration window for older clients).

import { PrivyClient } from '@privy-io/server-auth';
import { getSmartAccountAddress } from '../services/smartAccount.js';

const WALLET_CACHE_TTL_MS = 60 * 1000;
const walletCache = new Map(); // privy userId -> { wallets: string[], expires: number }

let privyClient = null;
let privyClientKey = '';

const isTestMode = () => process.env.NODE_ENV === 'test';
const isAuthRequired = () => (process.env.REQUIRE_AUTH || 'false').toLowerCase() === 'true';

const getPrivyClient = () => {
  const appId = process.env.PRIVY_APP_ID;
  const appSecret = process.env.PRIVY_APP_SECRET;
  if (!appId || !appSecret) return null;

  const key = `${appId}:${appSecret.length}`;
  if (!privyClient || privyClientKey !== key) {
    privyClient = new PrivyClient(appId, appSecret);
    privyClientKey = key;
  }
  return privyClient;
};

const isEthAddress = (addr) => typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr);

/** Ethereum wallets linked to a Privy user (embedded, external, Privy smart wallets). */
const getLinkedWallets = async (client, userId) => {
  const cached = walletCache.get(userId);
  if (cached && cached.expires > Date.now()) return cached.wallets;

  const user = await client.getUser(userId);
  const wallets = new Set();

  if (isEthAddress(user.wallet?.address)) wallets.add(user.wallet.address.toLowerCase());
  for (const account of user.linkedAccounts || []) {
    const isEthWallet = account.type === 'wallet' && (account.chainType || 'ethereum') === 'ethereum';
    if ((isEthWallet || account.type === 'smart_wallet') && isEthAddress(account.address)) {
      wallets.add(account.address.toLowerCase());
    }
  }

  const list = Array.from(wallets);
  walletCache.set(userId, { wallets: list, expires: Date.now() + WALLET_CACHE_TTL_MS });
  return list;
};

/** Verify the token and return { userId, wallets } or throw. */
const identify = async (token) => {
  const client = getPrivyClient();

  if (client) {
    const claims = await client.verifyAuthToken(token);
    return { userId: claims.userId, wallets: await getLinkedWallets(client, claims.userId) };
  }

  if (isTestMode()) {
    // Unsigned mock tokens: ONLY for the in-memory test suite.
    const parts = token.split('.');
    const payload = parts.length === 3 ? JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8')) : {};
    const wallets = isEthAddress(payload.address) ? [payload.address.toLowerCase()] : [];
    return { userId: payload.sub || payload.userId || 'mock_user', wallets };
  }

  const err = new Error('Privy server credentials are not configured');
  err.code = 'AUTH_NOT_CONFIGURED';
  throw err;
};

/**
 * Is `address` one the user may act as? Checks linked wallets first, then the
 * smart account derived from each linked wallet (needs the chain).
 */
const ownsAddress = async (wallets, address) => {
  if (wallets.includes(address)) return true;
  for (const owner of wallets) {
    if ((await getSmartAccountAddress(owner)) === address) return true;
  }
  return false;
};

const buildAuthMiddleware = ({ tokenRequired }) => async (req, res, next) => {
  const authHeader = req.headers?.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : null;

  if (!token) {
    if (tokenRequired || isAuthRequired()) {
      return res.status(401).json({
        error: 'Unauthorized: Missing required Bearer access token',
        code: 'AUTH_TOKEN_REQUIRED'
      });
    }

    // Migration window: older clients don't send tokens yet.
    console.warn(`[AuthMiddleware] Request to ${req.originalUrl} without Bearer token (REQUIRE_AUTH is off).`);
    return next();
  }

  let identity;
  try {
    identity = await identify(token);
  } catch (err) {
    if (err.code === 'AUTH_NOT_CONFIGURED') {
      console.error('[AuthMiddleware] PRIVY_APP_ID / PRIVY_APP_SECRET missing: rejecting authenticated request.');
      return res.status(503).json({
        error: 'Authentication is temporarily unavailable',
        code: 'AUTH_NOT_CONFIGURED'
      });
    }
    console.warn('[AuthMiddleware] Token verification failed:', err.message);
    return res.status(401).json({
      error: 'Unauthorized: Invalid or expired access token',
      code: 'INVALID_AUTH_TOKEN'
    });
  }

  req.user = { userId: identity.userId, allowedWallets: identity.wallets };

  const requested = String(req.body?.fromAddress || req.body?.userAddress || '').toLowerCase().trim();
  if (!requested) return next();

  try {
    if (!(await ownsAddress(identity.wallets, requested))) {
      console.warn(`[AuthMiddleware] Wallet mismatch: user ${identity.userId} tried to act as ${requested}`);
      return res.status(403).json({
        error: 'Forbidden: Provided wallet address does not belong to the authenticated user',
        code: 'WALLET_MISMATCH'
      });
    }
  } catch (err) {
    console.error('[AuthMiddleware] Could not derive smart account address:', err.message);
    return res.status(503).json({
      error: 'Could not verify wallet ownership right now. Please try again.',
      code: 'WALLET_CHECK_UNAVAILABLE'
    });
  }

  return next();
};

/** Verifies a token when present; requires one only when REQUIRE_AUTH=true. */
export const requireAuth = buildAuthMiddleware({ tokenRequired: false });

/** Always requires a valid token (for endpoints with no legacy clients). */
export const requireAuthStrict = buildAuthMiddleware({ tokenRequired: true });
