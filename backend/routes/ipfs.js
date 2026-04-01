// backend/routes/ipfs.js
// GET /api/ipfs/:hash
//
// Returns IPFS metadata for a given hash.
// Checks Redis cache first. On miss, fetches from Pinata gateway, stores in Redis.
//
// IPFS content is immutable — same hash = same content forever.
// TTL is 7 days (could safely be 30+ days).

import express from 'express';
import { cacheGet, cacheSet } from '../services/redis.js';

const router = express.Router();

const CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PINATA_GATEWAY_URL   = process.env.PINATA_GATEWAY_URL;
const PINATA_GATEWAY_TOKEN = process.env.PINATA_GATEWAY_TOKEN;

// ─── Fetch from IPFS ─────────────────────────────────────────────────────────

const fetchFromIPFS = async (hash) => {
  // Try Pinata private gateway first (faster, authenticated)
  if (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN) {
    const base = PINATA_GATEWAY_URL.startsWith('http')
      ? PINATA_GATEWAY_URL
      : `https://${PINATA_GATEWAY_URL}`;

    try {
      const res = await fetch(
        `${base}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) return res;
    } catch (err) {
      console.warn('[IPFS] Pinata gateway failed, trying public:', err.message);
    }
  }

  // Fallback: public IPFS gateway
  return fetch(`https://ipfs.io/ipfs/${hash}`, {
    signal: AbortSignal.timeout(10000)
  });
};

// ─── Parse IPFS Response ─────────────────────────────────────────────────────

const parseIPFSResponse = async (response, hash) => {
  const contentType = response.headers.get('content-type') || '';

  // Direct image — old Socio3 post format
  if (contentType.startsWith('image/')) {
    const base = PINATA_GATEWAY_URL?.startsWith('http')
      ? PINATA_GATEWAY_URL
      : `https://${PINATA_GATEWAY_URL}`;

    const imageUrl = (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN)
      ? `${base}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`
      : `https://ipfs.io/ipfs/${hash}`;

    return { isDirectImage: true, imageUrl, caption: '', description: '' };
  }

  // JSON metadata — new Socio3 post format
  const text = await response.text();
  if (text.trim().startsWith('{')) {
    try {
      return { ...JSON.parse(text), isDirectImage: false };
    } catch {
      // Fall through
    }
  }

  // Unknown — treat as direct image
  return {
    isDirectImage: true,
    imageUrl: `https://ipfs.io/ipfs/${hash}`,
    caption: '',
    description: ''
  };
};

// ─── Route Handler ────────────────────────────────────────────────────────────

// GET /api/ipfs/:hash
router.get('/:hash', async (req, res) => {
  const { hash } = req.params;

  if (!hash || hash.length < 10) {
    return res.status(400).json({ error: 'Invalid or missing hash' });
  }

  const cacheKey = `ipfs:${hash}`;

  try {
    // ── 1. Check Redis cache ───────────────────────────────────────────────
    const cached = await cacheGet(cacheKey);

    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.status(200).json({ ...cached, cached: true });
    }

    // ── 2. Cache MISS — fetch from IPFS ───────────────────────────────────
    res.setHeader('X-Cache', 'MISS');

    const ipfsResponse = await fetchFromIPFS(hash);

    if (!ipfsResponse.ok) {
      return res.status(502).json({
        error: 'IPFS fetch failed',
        status: ipfsResponse.status
      });
    }

    const metadata = await parseIPFSResponse(ipfsResponse, hash);

    // ── 3. Store in Redis (non-blocking — don't await) ─────────────────────
    cacheSet(cacheKey, metadata, CACHE_TTL_SECONDS)
      .catch(err => console.error('[IPFS Route] Redis store failed:', err.message));

    return res.status(200).json({ ...metadata, cached: false });

  } catch (err) {
    console.error('[IPFS Route] Error:', err.message);

    // Graceful degradation — still try direct IPFS even if Redis is down
    try {
      const fallbackResponse = await fetchFromIPFS(hash);
      const metadata = await parseIPFSResponse(fallbackResponse, hash);
      return res.status(200).json({ ...metadata, cached: false, source: 'fallback' });
    } catch (fallbackErr) {
      return res.status(500).json({
        error: 'IPFS fetch failed',
        details: fallbackErr.message
      });
    }
  }
});

export default router;
