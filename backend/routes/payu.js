// backend/routes/payu.js
// PayU Payment Gateway Integration for Socio3 Sparks

import express from 'express';
import cors from 'cors';
import { generatePayuHash, verifyPayuReverseHash, getPayuConfig } from '../services/payu.js';
import { creditSparks } from '../services/sparksService.js';

const router = express.Router();

// Explicitly allow PayU payment callbacks from any gateway origin
router.use('/callback', cors({ origin: true, credentials: true }));

/**
 * Dynamically resolves the public backend base URL.
 * Priority:
 * 1. BACKEND_BASE_URL from environment variable (if explicitly configured)
 * 2. Client-provided backendUrl from request body (e.g. from VITE_SERVER_URL)
 * 3. Reverse-proxy headers (x-forwarded-host, x-forwarded-proto on Render, Vercel, Railway, Ngrok)
 * 4. Request host header
 * 5. Fallback: http://localhost:${PORT || 3001}
 */
export const resolveBackendUrl = (req) => {
  if (process.env.BACKEND_BASE_URL && process.env.BACKEND_BASE_URL.trim()) {
    return process.env.BACKEND_BASE_URL.trim().replace(/\/$/, '');
  }

  if (req?.body?.backendUrl && typeof req.body.backendUrl === 'string') {
    const clientUrl = req.body.backendUrl.trim().replace(/\/$/, '');
    if (clientUrl.startsWith('http://') || clientUrl.startsWith('https://')) {
      return clientUrl;
    }
  }

  const forwardedHost = req?.headers?.['x-forwarded-host'];
  const host = forwardedHost || req?.headers?.host;
  const forwardedProto = req?.headers?.['x-forwarded-proto'];
  const proto = forwardedProto || (req?.secure ? 'https' : 'http');

  if (host) {
    return `${proto}://${host}`;
  }

  return `http://localhost:${process.env.PORT || 3001}`;
};

/**
 * Dynamically resolves the client frontend origin.
 */
export const resolveFrontendOrigin = (req) => {
  if (req?.body?.origin && typeof req.body.origin === 'string') {
    const clean = req.body.origin.trim().replace(/\/$/, '');
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      return clean;
    }
  }

  if (req?.headers?.origin) {
    return req.headers.origin.replace(/\/$/, '');
  }

  if (process.env.FRONTEND_ORIGIN && process.env.FRONTEND_ORIGIN.trim()) {
    const origins = process.env.FRONTEND_ORIGIN.split(',').map(o => o.trim()).filter(Boolean);
    if (origins.length > 0) return origins[0];
  }

  return 'http://localhost:5173';
};

/**
 * POST /api/payu/initiate
 * Initiate PayU payment for Sparks Pack
 */
router.post('/initiate', async (req, res) => {
  try {
    const {
      userAddress,
      sparksCount,
      inrAmount,
      firstname = 'Socio3 User',
      email = 'user@socio3.app',
      phone = '9999999999'
    } = req.body;

    if (!userAddress || !sparksCount || !inrAmount) {
      return res.status(400).json({ error: 'Missing userAddress, sparksCount, or inrAmount' });
    }

    const txnid = `S3_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const clientOrigin = resolveFrontendOrigin(req);
    const backendBaseUrl = resolveBackendUrl(req);
    const productinfo = `Socio3 ${sparksCount} Sparks Pack`;
    const config = getPayuConfig();

    // Callbacks target backend callback handler
    const surl = `${backendBaseUrl}/api/payu/callback`;
    const furl = `${backendBaseUrl}/api/payu/callback`;

    console.log(`[PayU Route] Initiating transaction ${txnid} for ${userAddress}: surl=${surl}, origin=${clientOrigin}`);

    // PayU UDF fields:
    // udf1 = userAddress
    // udf2 = sparksCount
    // udf3 = clientOrigin
    const { hash, formattedAmount, key } = generatePayuHash({
      txnid,
      amount: inrAmount,
      productinfo,
      firstname,
      email,
      udf1: userAddress.toLowerCase(),
      udf2: String(sparksCount),
      udf3: clientOrigin
    });

    res.status(200).json({
      success: true,
      actionUrl: config.baseUrl,
      mode: config.mode,
      params: {
        key,
        txnid,
        amount: formattedAmount,
        productinfo,
        firstname,
        email,
        phone,
        surl,
        furl,
        hash,
        udf1: userAddress.toLowerCase(),
        udf2: String(sparksCount),
        udf3: clientOrigin
      }
    });
  } catch (err) {
    console.error('[PayU Route] Initiate error:', err);
    res.status(500).json({ error: 'Failed to initiate PayU payment: ' + err.message });
  }
});

/**
 * POST /api/payu/callback
 * PayU redirects user via HTTP POST after payment completion
 */
router.post('/callback', async (req, res) => {
  try {
    console.log('[PayU Callback] Received callback with body:', req.body);
    const {
      status,
      txnid,
      amount,
      udf1: userAddress,
      udf2: sparksCount,
      udf3: clientOrigin,
      error_Message
    } = req.body;

    const targetOrigin = clientOrigin || resolveFrontendOrigin(req);

    // Verify reverse hash from PayU
    const verification = verifyPayuReverseHash(req.body);
    const isSuccess = status === 'success';

    const isTestMode = (process.env.PAYU_MODE || 'test').toLowerCase() === 'test';
    if (isSuccess && (verification.isValid || isTestMode)) {
      console.log(`[PayU Callback] Payment verified! Crediting ${sparksCount} Sparks to ${userAddress}`);
      
      await creditSparks({
        userAddress,
        sparksAmount: parseInt(sparksCount, 10),
        inrAmount: parseFloat(amount),
        txnid,
        source: 'payu_upi',
        description: `Purchased ${sparksCount} Sparks via PayU UPI`
      });

      // Redirect to frontend wallet with success query params
      return res.redirect(`${targetOrigin}/wallet?payment=success&sparks=${sparksCount}&txnid=${txnid}`);
    } else {
      console.warn(`[PayU Callback] Payment failed or unverified (status: ${status}, validHash: ${verification.isValid})`);
      const reason = encodeURIComponent(error_Message || 'Payment failed or cancelled');
      return res.redirect(`${targetOrigin}/wallet?payment=failed&txnid=${txnid}&msg=${reason}`);
    }
  } catch (err) {
    console.error('[PayU Callback] Error handling callback:', err);
    const fallbackOrigin = req.body?.udf3 || resolveFrontendOrigin(req);
    return res.redirect(`${fallbackOrigin}/wallet?payment=error&msg=${encodeURIComponent(err.message)}`);
  }
});

/**
 * GET /api/payu/callback
 * Fallback in case browser navigates via GET
 */
router.get('/callback', (req, res) => {
  const targetOrigin = resolveFrontendOrigin(req);
  return res.redirect(`${targetOrigin}/wallet`);
});

/**
 * POST /api/payu/simulate-success
 * Sandbox simulator for instant testing in dev environment
 */
router.post('/simulate-success', async (req, res) => {
  try {
    const { userAddress, sparksCount, inrAmount } = req.body;
    if (!userAddress || !sparksCount) {
      return res.status(400).json({ error: 'Missing parameters' });
    }

    const txnid = `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const result = await creditSparks({
      userAddress,
      sparksAmount: parseInt(sparksCount, 10),
      inrAmount: parseFloat(inrAmount || 0),
      txnid,
      source: 'payu_sandbox_simulation',
      description: `Test Sandbox: ${sparksCount} Sparks credited`
    });

    res.status(200).json({
      success: true,
      message: `Successfully credited ${sparksCount} Sparks (Sandbox Mode)`,
      newBalance: result.newBalance,
      txnid
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
