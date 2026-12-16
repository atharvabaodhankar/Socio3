// backend/routes/payu.js
// Hardened PayU Payment Gateway Integration for Socio3 Sparks
//
// Payment lifecycle (payment_intents/{txnid}.status):
//   initiated --(verified success, amount matches)--> credited
//   initiated --(verified failure)------------------> failed
//   initiated --(paid amount != intent amount)------> amount_mismatch (manual review)
//   initiated --(PayU never saw it, > 1 day)--------> abandoned
// Every transition goes through settlePaymentIntent(), one Firestore transaction,
// so the browser callback, the webhook and the reconciliation job can race safely.

import express from 'express';
import { generatePayuHash, verifyPayuReverseHash, getPayuConfig } from '../services/payu.js';
import { creditSparks, settlePaymentIntent } from '../services/sparksService.js';
import { confirmWithPayu } from '../services/payuReconcile.js';
import { db } from '../services/firebaseAdmin.js';
import { findSparkPack, packTotalSparks } from '../config/sparksPacks.js';

const router = express.Router();

const DEFAULT_REDIRECT_ORIGINS = [
  'https://socio3.app',
  'https://www.socio3.app',
  'https://socio3.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8081'
];

const getAllowedRedirectOrigins = () => {
  const configured = (process.env.FRONTEND_ORIGIN || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  return [...DEFAULT_REDIRECT_ORIGINS, ...configured];
};

const getDefaultOrigin = () => {
  const configured = (process.env.FRONTEND_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
  return (configured[0] || 'http://localhost:5173').replace(/\/$/, '');
};

/**
 * Validates and safely resolves frontend origin for redirects.
 * Prevents open redirect attacks by checking against allowlist.
 */
export const resolveSafeOrigin = (requestedOrigin) => {
  if (typeof requestedOrigin === 'string' && requestedOrigin.trim()) {
    const clean = requestedOrigin.trim().replace(/\/$/, '');
    const isAllowed =
      getAllowedRedirectOrigins().includes(clean) ||
      /^https:\/\/[a-z0-9-]+\.socio3\.app$/.test(clean) ||
      /^https:\/\/socio3(-[a-zA-Z0-9_-]+)?\.vercel\.app$/.test(clean);
    if (isAllowed) return clean;
  }

  return getDefaultOrigin();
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

  if (host) {
    const protocol = forwardedProto ? forwardedProto.split(',')[0].trim() : (req.secure ? 'https' : 'http');
    return `${protocol}://${host}`;
  }

  return `http://localhost:${process.env.PORT || 3001}`;
};

const walletRedirect = (origin, params) => {
  const query = new URLSearchParams(params).toString();
  return `${origin}/wallet?${query}`;
};

/**
 * POST /api/payu/initiate
 * Starts a PayU payment for a Sparks pack and records the server-side intent.
 * The price comes from config/sparksPacks.js; the client only chooses a pack.
 */
router.post('/initiate', async (req, res) => {
  try {
    const {
      userAddress,
      packId,
      sparksCount,
      inrAmount,
      firstname = 'Socio3 User',
      email = 'user@socio3.app',
      phone = '9999999999'
    } = req.body || {};

    const cleanAddr = String(userAddress || '').toLowerCase().trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(cleanAddr)) {
      return res.status(400).json({ error: 'Invalid user wallet address' });
    }

    const pack = findSparkPack({ packId, sparksCount });
    if (!pack) {
      return res.status(400).json({ error: 'Unknown Sparks pack', code: 'UNKNOWN_PACK' });
    }

    // A client that still sends a price must agree with ours (catches stale apps).
    if (inrAmount !== undefined && inrAmount !== null && inrAmount !== '' &&
        Math.abs(parseFloat(inrAmount) - pack.priceInr) > 0.01) {
      return res.status(400).json({
        error: 'Price has changed. Please refresh and try again.',
        code: 'PRICE_MISMATCH'
      });
    }

    const sparks = packTotalSparks(pack);
    const amount = pack.priceInr;
    const txnid = `S3_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const safeClientOrigin = resolveSafeOrigin(req.body?.origin || req.headers.origin);
    const backendBaseUrl = resolveBackendUrl(req);
    const productinfo = `Socio3 ${sparks} Sparks Pack`;
    const config = getPayuConfig();

    const surl = `${backendBaseUrl}/api/payu/callback`;
    const furl = `${backendBaseUrl}/api/payu/callback`;

    // PayU UDF fields: udf1 = userAddress, udf2 = sparksCount, udf3 = clientOrigin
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

    // Record the intent only once the hash is ready (missing live credentials throw above).
    await db.collection('payment_intents').doc(txnid).set({
      txnid,
      userAddress: cleanAddr,
      packId: pack.id,
      sparksCount: sparks,
      inrAmount: amount,
      clientOrigin: safeClientOrigin,
      status: 'initiated',
      createdAt: String(Date.now())
    });

    res.status(200).json({
      success: true,
      actionUrl: config.baseUrl,
      mode: config.mode,
      pack: { id: pack.id, sparks, priceInr: amount },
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
 * PayU redirects the user's browser here (surl/furl) after payment.
 * Verified by PayU's reverse hash; settles the intent, then redirects to /wallet.
 * If this never happens (tab closed), the webhook / reconciliation job settles it.
 */
router.post('/callback', async (req, res) => {
  const body = req.body || {};
  const { status, txnid, amount, error_Message } = body;

  try {
    if (!txnid) {
      return res.status(400).send('Missing transaction id in callback');
    }

    const intentDoc = await db.collection('payment_intents').doc(txnid).get();
    if (!intentDoc.exists) {
      console.warn(`[PayU Callback] Unknown transaction intent: ${txnid}`);
      return res.redirect(walletRedirect(getDefaultOrigin(), { payment: 'failed', msg: 'Unknown transaction' }));
    }

    const intent = intentDoc.data();
    const targetOrigin = resolveSafeOrigin(intent.clientOrigin);

    // Unsigned or forged posts must not change anything: anyone can POST here.
    const verification = verifyPayuReverseHash(body);
    if (!verification.isValid) {
      console.warn(`[PayU Callback] Invalid reverse hash for ${txnid}; ignoring and leaving intent open`);
      if (intent.status === 'credited') {
        return res.redirect(walletRedirect(targetOrigin, { payment: 'success', sparks: intent.sparksCount, txnid }));
      }
      return res.redirect(walletRedirect(targetOrigin, {
        payment: 'pending',
        txnid,
        msg: 'We are confirming your payment with PayU'
      }));
    }

    const settled = await settlePaymentIntent({
      txnid,
      outcome: status === 'success' ? 'success' : 'failure',
      paidAmount: parseFloat(amount),
      via: 'callback',
      errorMessage: error_Message
    });

    switch (settled.result) {
      case 'credited':
      case 'already_credited':
        return res.redirect(walletRedirect(targetOrigin, { payment: 'success', sparks: intent.sparksCount, txnid }));
      case 'amount_mismatch':
        console.warn(`[PayU Callback] Amount mismatch for ${txnid}: expected ₹${intent.inrAmount}, PayU reported ₹${amount}`);
        return res.redirect(walletRedirect(targetOrigin, {
          payment: 'failed',
          txnid,
          msg: 'Payment amount did not match. Contact support with this transaction id.'
        }));
      default:
        return res.redirect(walletRedirect(targetOrigin, {
          payment: 'failed',
          txnid,
          msg: error_Message || 'Payment cancelled or declined'
        }));
    }
  } catch (err) {
    console.error('[PayU Callback] Error handling callback:', err);
    return res.redirect(walletRedirect(getDefaultOrigin(), {
      payment: 'pending',
      txnid: txnid || '',
      msg: 'We are confirming your payment with PayU'
    }));
  }
});

/**
 * POST /api/payu/webhook
 * Server-to-server notification from PayU (configure in PayU Dashboard → Webhooks).
 * The body is only used to learn the txnid; the actual status is fetched from
 * PayU's verify_payment API, so a spoofed or unexpected payload cannot credit anything.
 * Always answers 200 for unknown/irrelevant events (PayU's test ping included);
 * answers 500 only on an internal error so PayU retries.
 */
router.post('/webhook', async (req, res) => {
  const txnid = String(req.body?.txnid || '').trim();

  if (!txnid || !/^[A-Za-z0-9_-]{1,64}$/.test(txnid)) {
    return res.status(200).json({ received: true, action: 'ignored' });
  }

  try {
    const intentDoc = await db.collection('payment_intents').doc(txnid).get();
    if (!intentDoc.exists || intentDoc.data().status !== 'initiated') {
      return res.status(200).json({ received: true, action: 'none' });
    }

    const outcome = await confirmWithPayu(txnid, 'webhook');
    return res.status(200).json({ received: true, action: outcome.result });
  } catch (err) {
    console.error(`[PayU Webhook] Error settling ${txnid}:`, err.message);
    return res.status(500).json({ received: false });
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
    const { userAddress, packId, sparksCount } = req.body || {};
    const pack = findSparkPack({ packId, sparksCount });
    if (!userAddress || !pack) {
      return res.status(400).json({ error: 'Missing userAddress or unknown Sparks pack' });
    }

    const sparks = packTotalSparks(pack);
    const txnid = `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const result = await creditSparks({
      userAddress,
      sparksAmount: sparks,
      inrAmount: pack.priceInr,
      txnid,
      source: 'payu_sandbox_simulation',
      description: `Test Sandbox: ${sparks} Sparks credited`
    });

    res.status(200).json({
      success: true,
      message: `Successfully credited ${sparks} Sparks (Sandbox Mode)`,
      newBalance: result.newBalance,
      txnid
    });
  } catch (err) {
    console.error('[PayU Route] Simulation error:', err.message);
    res.status(500).json({ error: 'Simulation failed' });
  }
});

export default router;
