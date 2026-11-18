// backend/routes/payu.js
// Hardened PayU Payment Gateway Integration for Socio3 Sparks

import express from 'express';
import cors from 'cors';
import { generatePayuHash, verifyPayuReverseHash, getPayuConfig } from '../services/payu.js';
import { creditSparks } from '../services/sparksService.js';
import { db } from '../services/firebaseAdmin.js';

const router = express.Router();

const ALLOWED_REDIRECT_ORIGINS = [
  'https://socio3.app',
  'https://www.socio3.app',
  'https://socio3.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8081'
];

/**
 * Validates and safely resolves frontend origin for redirects.
 * Prevents open redirect attacks by checking against allowlist.
 */
export const resolveSafeOrigin = (requestedOrigin) => {
  if (process.env.FRONTEND_ORIGIN) {
    const configuredOrigins = process.env.FRONTEND_ORIGIN.split(',').map(o => o.trim()).filter(Boolean);
    ALLOWED_REDIRECT_ORIGINS.push(...configuredOrigins);
  }

  if (typeof requestedOrigin === 'string' && requestedOrigin.trim()) {
    const clean = requestedOrigin.trim().replace(/\/$/, '');
    const isAllowed = ALLOWED_REDIRECT_ORIGINS.some(allowed => 
      clean === allowed ||
      clean.endsWith('.socio3.app') ||
      /^https:\/\/socio3(-[a-zA-Z0-9_-]+)?\.vercel\.app$/.test(clean)
    );
    if (isAllowed) return clean;
  }

  return process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
};

/**
 * Dynamically resolves the public backend base URL for callbacks.
 */
export const resolveBackendUrl = (req) => {
  if (process.env.BACKEND_BASE_URL && process.env.BACKEND_BASE_URL.trim()) {
    return process.env.BACKEND_BASE_URL.trim().replace(/\/$/, '');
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
 * POST /api/payu/initiate
 * Initiate PayU payment for Sparks Pack and record server-side intent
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

    const cleanAddr = userAddress.toLowerCase().trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(cleanAddr)) {
      return res.status(400).json({ error: 'Invalid user wallet address' });
    }

    const sparks = parseInt(sparksCount, 10);
    const amount = parseFloat(inrAmount);

    if (isNaN(sparks) || sparks <= 0 || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'sparksCount and inrAmount must be positive numbers' });
    }

    const txnid = `S3_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const safeClientOrigin = resolveSafeOrigin(req.body.origin || req.headers.origin);
    const backendBaseUrl = resolveBackendUrl(req);
    const productinfo = `Socio3 ${sparks} Sparks Pack`;
    const config = getPayuConfig();

    // Callbacks target backend callback handler
    const surl = `${backendBaseUrl}/api/payu/callback`;
    const furl = `${backendBaseUrl}/api/payu/callback`;

    // ── Save server-side payment intent in Firestore for validation on callback ──
    await db.collection('payment_intents').doc(txnid).set({
      txnid,
      userAddress: cleanAddr,
      sparksCount: sparks,
      inrAmount: amount,
      clientOrigin: safeClientOrigin,
      status: 'initiated',
      createdAt: String(Date.now())
    });

    // PayU UDF fields:
    // udf1 = userAddress
    // udf2 = sparksCount
    // udf3 = clientOrigin
    const { hash, formattedAmount, key } = generatePayuHash({
      txnid,
      amount,
      productinfo,
      firstname,
      email,
      udf1: cleanAddr,
      udf2: String(sparks),
      udf3: safeClientOrigin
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
        udf1: cleanAddr,
        udf2: String(sparks),
        udf3: safeClientOrigin
      }
    });
  } catch (err) {
    console.error('[PayU Route] Initiate error:', err);
    res.status(500).json({ error: 'Failed to initiate PayU payment' });
  }
});

/**
 * POST /api/payu/callback
 * PayU redirects user via HTTP POST after payment completion.
 * Hardened with: reverse hash check, server-side intent verification, replay protection, and safe redirect.
 */
router.post('/callback', async (req, res) => {
  try {
    const {
      status,
      txnid,
      amount,
      error_Message
    } = req.body;

    if (!txnid) {
      return res.status(400).send('Missing transaction id in callback');
    }

    // ── 1. Fetch server-side payment intent ─────────────────────────────────
    const intentDoc = await db.collection('payment_intents').doc(txnid).get();
    if (!intentDoc.exists) {
      console.warn(`[PayU Callback] Unknown transaction intent: ${txnid}`);
      const fallbackOrigin = resolveSafeOrigin(req.body?.udf3);
      return res.redirect(`${fallbackOrigin}/wallet?payment=failed&msg=Unknown+transaction`);
    }

    const intent = intentDoc.data();
    const targetOrigin = resolveSafeOrigin(intent.clientOrigin);

    // ── 2. Replay Protection: Check if already processed ────────────────────
    if (intent.status === 'credited') {
      console.log(`[PayU Callback] Idempotency: txnid ${txnid} was already credited. Redirecting safely.`);
      return res.redirect(`${targetOrigin}/wallet?payment=success&sparks=${intent.sparksCount}&txnid=${txnid}`);
    }

    // ── 3. Verify reverse hash from PayU ───────────────────────────────────
    const verification = verifyPayuReverseHash(req.body);
    const isSuccess = status === 'success';

    if (!verification.isValid) {
      console.warn(`[PayU Callback] Security alert: Invalid reverse hash signature for txnid ${txnid}`);
      await db.collection('payment_intents').doc(txnid).update({
        status: 'signature_failed',
        failedAt: String(Date.now())
      });
      return res.redirect(`${targetOrigin}/wallet?payment=failed&txnid=${txnid}&msg=Invalid+signature`);
    }

    // ── 4. Verify amount against server-side intent ─────────────────────────
    const receivedAmount = parseFloat(amount);
    if (Math.abs(receivedAmount - intent.inrAmount) > 0.01) {
      console.warn(`[PayU Callback] Security alert: Amount mismatch for ${txnid}. Expected ₹${intent.inrAmount}, received ₹${receivedAmount}`);
      await db.collection('payment_intents').doc(txnid).update({
        status: 'amount_mismatch',
        failedAt: String(Date.now())
      });
      return res.redirect(`${targetOrigin}/wallet?payment=failed&txnid=${txnid}&msg=Amount+tampering+detected`);
    }

    if (isSuccess) {
      console.log(`[PayU Callback] Payment verified! Crediting ${intent.sparksCount} Sparks to ${intent.userAddress}`);

      // Credit sparks atomically using SERVER-SIDE intent parameters
      await creditSparks({
        userAddress: intent.userAddress,
        sparksAmount: intent.sparksCount,
        inrAmount: intent.inrAmount,
        txnid,
        source: 'payu_upi',
        description: `Purchased ${intent.sparksCount} Sparks via PayU UPI`
      });

      // Mark intent as credited
      await db.collection('payment_intents').doc(txnid).update({
        status: 'credited',
        creditedAt: String(Date.now())
      });

      return res.redirect(`${targetOrigin}/wallet?payment=success&sparks=${intent.sparksCount}&txnid=${txnid}`);
    } else {
      console.warn(`[PayU Callback] Payment failed (status: ${status}) for ${txnid}`);
      await db.collection('payment_intents').doc(txnid).update({
        status: 'failed',
        failedAt: String(Date.now()),
        error: error_Message || 'Payment failed'
      });
      const reason = encodeURIComponent(error_Message || 'Payment cancelled or declined');
      return res.redirect(`${targetOrigin}/wallet?payment=failed&txnid=${txnid}&msg=${reason}`);
    }
  } catch (err) {
    console.error('[PayU Callback] Error handling callback:', err);
    const fallbackOrigin = resolveSafeOrigin(req.body?.udf3);
    return res.redirect(`${fallbackOrigin}/wallet?payment=error&msg=${encodeURIComponent('Internal error processing payment')}`);
  }
});

/**
 * GET /api/payu/callback
 * Fallback in case browser navigates via GET
 */
router.get('/callback', (req, res) => {
  const targetOrigin = resolveSafeOrigin(req.query?.origin);
  return res.redirect(`${targetOrigin}/wallet`);
});

/**
 * POST /api/payu/simulate-success
 * Sandbox simulator strictly restricted to non-production environments
 */
router.post('/simulate-success', async (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const isSimEnabled = process.env.ENABLE_PAYU_SIMULATION === 'true';

  if (isProd || !isSimEnabled) {
    return res.status(403).json({
      error: 'PayU simulation endpoint is permanently disabled in this environment',
      code: 'SIMULATION_DISABLED'
    });
  }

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
