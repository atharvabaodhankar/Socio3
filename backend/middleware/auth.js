// backend/middleware/auth.js
// Privy Access Token Verification & Wallet Identity Middleware

import { PrivyClient } from '@privy-io/server-auth';

const PRIVY_APP_ID = process.env.PRIVY_APP_ID;
const PRIVY_APP_SECRET = process.env.PRIVY_APP_SECRET;
const REQUIRE_AUTH = (process.env.REQUIRE_AUTH || 'false').toLowerCase() === 'true';

let privyClient = null;

if (PRIVY_APP_ID && PRIVY_APP_SECRET) {
  try {
    privyClient = new PrivyClient(PRIVY_APP_ID, PRIVY_APP_SECRET);
    console.log('[AuthMiddleware] Initialized PrivyClient with server auth credentials');
  } catch (err) {
    console.error('[AuthMiddleware] Failed to initialize PrivyClient:', err.message);
  }
} else {
  console.warn('[AuthMiddleware] PRIVY_APP_ID or PRIVY_APP_SECRET not set. Token verification will operate in development/mock verification mode.');
}

/**
 * Middleware: Verify Privy Access Token and derive authorized wallet addresses
 */
export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : null;

  if (!token) {
    if (REQUIRE_AUTH) {
      return res.status(401).json({
        error: 'Unauthorized: Missing required Bearer access token',
        code: 'AUTH_TOKEN_REQUIRED'
      });
    }

    // Backward compatibility mode for existing website before token migration
    console.warn(`[AuthMiddleware] Warning: Request to ${req.originalUrl} without Bearer token. Permitted under backward compatibility.`);
    return next();
  }

  try {
    let verifiedUserId = null;
    let allowedWallets = new Set();

    if (privyClient) {
      const verifiedClaims = await privyClient.verifyAuthToken(token);
      verifiedUserId = verifiedClaims.userId;

      // Fetch user profile from Privy to retrieve associated wallets
      const user = await privyClient.getUser(verifiedUserId);
      if (user.wallet?.address) {
        allowedWallets.add(user.wallet.address.toLowerCase());
      }
      if (Array.isArray(user.linkedAccounts)) {
        user.linkedAccounts.forEach((account) => {
          if (account.type === 'wallet' && account.address) {
            allowedWallets.add(account.address.toLowerCase());
          }
        });
      }
    } else {
      // In test/mock mode or when Privy server credentials are not yet configured:
      // Decode JWT payload safely without full verification if valid format
      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
          verifiedUserId = payload.sub || payload.userId || 'mock_user';
          if (payload.address) {
            allowedWallets.add(payload.address.toLowerCase());
          }
        }
      } catch (decodeErr) {
        console.warn('[AuthMiddleware] Could not decode token in mock mode:', decodeErr.message);
      }
    }

    req.user = {
      userId: verifiedUserId,
      allowedWallets: Array.from(allowedWallets)
    };

    // If caller provided fromAddress or userAddress in request body, verify ownership
    const requestedAddress = (req.body.fromAddress || req.body.userAddress || '').toLowerCase().trim();
    if (requestedAddress && allowedWallets.size > 0 && !allowedWallets.has(requestedAddress)) {
      console.warn(`[AuthMiddleware] Impersonation attempt: token user ${verifiedUserId} attempted to act as ${requestedAddress}`);
      return res.status(403).json({
        error: 'Forbidden: Provided wallet address does not belong to the authenticated user',
        code: 'WALLET_MISMATCH'
      });
    }

    next();
  } catch (err) {
    console.error('[AuthMiddleware] Token verification error:', err.message);
    return res.status(401).json({
      error: 'Unauthorized: Invalid or expired access token',
      code: 'INVALID_AUTH_TOKEN'
    });
  }
};
