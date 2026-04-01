// backend/routes/faucet.js
// POST /api/faucet
//
// Secure faucet proxy. The FAUCET_MASTER_PASSWORD lives only in this server's
// environment — it is never sent to the frontend or included in any VITE_ variable.
//
// Rate limiting: 1 request per address per 24 hours (tracked in Redis).
// This prevents draining the faucet if someone finds the endpoint.

import express from 'express';
import { cacheGet, cacheSet } from '../services/redis.js';

const router = express.Router();

const FAUCET_API_URL       = process.env.FAUCET_API_URL;
const FAUCET_MASTER_PASSWORD = process.env.FAUCET_MASTER_PASSWORD;

const RATE_LIMIT_TTL = 60 * 60 * 24; // 24 hours in seconds

// POST /api/faucet
router.post('/', async (req, res) => {
  const { address } = req.body;

  if (!address || typeof address !== 'string' || !address.startsWith('0x')) {
    return res.status(400).json({ error: 'Invalid wallet address' });
  }

  if (!FAUCET_API_URL || !FAUCET_MASTER_PASSWORD) {
    console.error('[Faucet] FAUCET_API_URL or FAUCET_MASTER_PASSWORD not configured');
    return res.status(500).json({ error: 'Faucet service not configured' });
  }

  const rateLimitKey = `faucet:ratelimit:${address.toLowerCase()}`;

  try {
    // ── 1. Rate limit check ────────────────────────────────────────────────
    const recentRequest = await cacheGet(rateLimitKey);

    if (recentRequest) {
      return res.status(429).json({
        error: 'Rate limit: this address has already received POL in the last 24 hours',
        nextAvailableAt: recentRequest.timestamp + RATE_LIMIT_TTL * 1000
      });
    }

    // ── 2. Call external faucet with password (server-side only) ──────────
    const faucetResponse = await fetch(FAUCET_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        address,
        network: 'polygon',
        masterPassword: FAUCET_MASTER_PASSWORD  // NEVER exposed to frontend
      }),
      signal: AbortSignal.timeout(15000) // 15 second timeout
    });

    const data = await faucetResponse.json();

    if (!faucetResponse.ok) {
      throw new Error(data.error || `Faucet returned ${faucetResponse.status}`);
    }

    // ── 3. Store rate limit in Redis ───────────────────────────────────────
    cacheSet(rateLimitKey, { timestamp: Date.now() }, RATE_LIMIT_TTL)
      .catch(err => console.error('[Faucet] Rate limit store failed:', err.message));

    console.log(`[Faucet] Sent POL to ${address} — tx: ${data.transactionHash}`);

    return res.status(200).json({
      success: true,
      transactionHash: data.transactionHash,
      amount: data.amount,
      explorerUrl: data.explorerUrl,
      message: data.message,
      currency: data.currency
    });

  } catch (err) {
    console.error('[Faucet] Error:', err.message);
    return res.status(500).json({
      success: false,
      error: err.message
    });
  }
});

// GET /api/faucet/status
router.get('/status', async (req, res) => {
  try {
    const response = await fetch(
      FAUCET_API_URL.replace('/faucet', '/status'),
      { signal: AbortSignal.timeout(5000) }
    );
    const data = await response.json();
    return res.status(200).json(data);
  } catch (err) {
    return res.status(503).json({ error: 'Faucet status check failed' });
  }
});

export default router;
