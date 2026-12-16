// backend/routes/ipfs.js
// IPFS Metadata Proxy & Secure Authenticated Upload Service

import express from 'express';
import multer from 'multer';
import { cacheGet, cacheSet } from '../services/redis.js';
import { requireAuthStrict } from '../middleware/auth.js';

const router = express.Router();

const CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PINATA_GATEWAY_URL = process.env.PINATA_GATEWAY_URL || process.env.VITE_PINATA_GATEWAY_URL;
const PINATA_GATEWAY_TOKEN = process.env.PINATA_GATEWAY_TOKEN || process.env.VITE_PINATA_GATEWAY_TOKEN;
const PINATA_JWT = process.env.PINATA_JWT || process.env.VITE_PINATA_JWT;
const JIGSAWSTACK_API_KEY = process.env.JIGSAWSTACK_API_KEY || process.env.VITE_JIGSAWSTACK_API_KEY;

// Configure multer memory storage (15MB limit)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'video/mp4',
  'application/json'
];

/**
 * Validate IPFS CID format (v0 CID starts with Qm, 46 chars; v1 starts with bafy, 59+ chars)
 */
export const isValidIpfsCid = (cid) => {
  if (typeof cid !== 'string') return false;
  const clean = cid.trim();
  return /^(Qm[1-9A-HJ-NP-za-km-z]{44}|bafy[a-z0-9]{50,65})$/.test(clean) ||
         /^[a-zA-Z0-9]{46,65}$/.test(clean);
};

/**
 * Safe gateway base URL helper (ensures no trailing tokens or query parameters)
 */
export const getSafeGatewayBase = () => {
  if (!PINATA_GATEWAY_URL) return 'https://ipfs.io';
  const clean = PINATA_GATEWAY_URL.trim().replace(/\/$/, '');
  return clean.startsWith('http') ? clean : `https://${clean}`;
};

/**
 * Fetch from IPFS via private or public gateway internally
 */
const fetchFromIPFS = async (hash) => {
  if (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN) {
    const base = getSafeGatewayBase();
    try {
      const res = await fetch(
        `${base}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) return res;
    } catch (err) {
      console.warn('[IPFS] Pinata gateway internal fetch error, trying public fallback:', err.message);
    }
  }

  return fetch(`https://ipfs.io/ipfs/${hash}`, {
    signal: AbortSignal.timeout(10000)
  });
};

/**
 * Parse IPFS response ensuring ZERO tokens or secrets are exposed in the output
 */
const parseIPFSResponse = async (response, hash) => {
  const contentType = response.headers.get('content-type') || '';
  const safeBase = getSafeGatewayBase();
  const safeImageUrl = `${safeBase}/ipfs/${hash}`;

  if (contentType.startsWith('image/')) {
    return { isDirectImage: true, imageUrl: safeImageUrl, caption: '', description: '' };
  }

  const text = await response.text();
  if (text.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      // Strip any sensitive tokens from embedded imageUrls if present
      if (parsed.imageUrl && typeof parsed.imageUrl === 'string') {
        parsed.imageUrl = parsed.imageUrl.split('?')[0];
      }
      return { ...parsed, isDirectImage: false };
    } catch {
      // Fall through
    }
  }

  return {
    isDirectImage: true,
    imageUrl: safeImageUrl,
    caption: '',
    description: ''
  };
};

const isProduction = () => process.env.NODE_ENV === 'production';
const nsfwFailOpen = () => (process.env.NSFW_FAIL_OPEN || 'false').toLowerCase() === 'true';

/** Auth headers for the Pinata API: prefer a JWT, fall back to an API key pair. */
const getPinataAuthHeaders = () => {
  if (PINATA_JWT) return { Authorization: `Bearer ${PINATA_JWT}` };
  if (process.env.PINATA_API_KEY && process.env.PINATA_API_SECRET) {
    return {
      pinata_api_key: process.env.PINATA_API_KEY,
      pinata_secret_api_key: process.env.PINATA_API_SECRET
    };
  }
  return null;
};

/** URL JigsawStack can fetch the pinned file from (gateway token stays server-to-server). */
const getModerationUrl = (hash) => {
  if (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN) {
    return `${getSafeGatewayBase()}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`;
  }
  return `https://ipfs.io/ipfs/${hash}`;
};

/**
 * NSFW check with JigsawStack (same endpoint and response field the web app used).
 * Returns { safe: true } | { safe: false, reason } | { error } when it could not decide.
 */
const checkNsfw = async (hash) => {
  if (!JIGSAWSTACK_API_KEY) {
    return { error: 'JIGSAWSTACK_API_KEY not configured' };
  }

  try {
    const res = await fetch('https://api.jigsawstack.com/v1/validate/nsfw', {
      method: 'POST',
      headers: {
        'x-api-key': JIGSAWSTACK_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: getModerationUrl(hash) }),
      signal: AbortSignal.timeout(20000)
    });

    if (!res.ok) {
      return { error: `JigsawStack responded ${res.status}` };
    }

    const data = await res.json();
    if (typeof data.nsfw !== 'boolean') {
      return { error: 'Unexpected JigsawStack response' };
    }
    return data.nsfw ? { safe: false, reason: 'Content flagged by automated NSFW moderation' } : { safe: true };
  } catch (err) {
    return { error: err.message };
  }
};

const unpinFromPinata = async (hash) => {
  const headers = getPinataAuthHeaders();
  if (!headers || !hash) return;
  try {
    await fetch(`https://api.pinata.cloud/pinning/unpin/${hash}`, { method: 'DELETE', headers });
  } catch (err) {
    console.error(`[IPFS Upload] Failed to unpin ${hash}:`, err.message);
  }
};

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * GET /api/ipfs/:hash
 * Returns IPFS metadata without leaking Pinata tokens
 */
router.get('/:hash', async (req, res) => {
  const { hash } = req.params;

  if (!hash || !isValidIpfsCid(hash)) {
    return res.status(400).json({ error: 'Invalid or missing IPFS CID hash' });
  }

  const cacheKey = `ipfs:${hash}`;

  try {
    // 1. Check Redis cache
    const cached = await cacheGet(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.status(200).json({ ...cached, cached: true });
    }

    // 2. Fetch from IPFS internally
    res.setHeader('X-Cache', 'MISS');
    const ipfsResponse = await fetchFromIPFS(hash);

    if (!ipfsResponse.ok) {
      return res.status(502).json({
        error: 'IPFS fetch failed',
        status: ipfsResponse.status
      });
    }

    const metadata = await parseIPFSResponse(ipfsResponse, hash);

    // 3. Store in Redis
    cacheSet(cacheKey, metadata, CACHE_TTL_SECONDS)
      .catch((err) => console.error('[IPFS Route] Redis store failed:', err.message));

    return res.status(200).json({ ...metadata, cached: false });
  } catch (err) {
    console.error('[IPFS Route] Error:', err.message);
    return res.status(500).json({ error: 'IPFS gateway error' });
  }
});

/**
 * POST /api/ipfs/upload
 * Authenticated upload to IPFS with MIME validation and NSFW moderation.
 * Images are pinned, checked by JigsawStack, and unpinned again if flagged
 * (or if the check cannot run, unless NSFW_FAIL_OPEN=true).
 */
router.post('/upload', requireAuthStrict, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { mimetype, size, buffer, originalname } = req.file;

    if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
      return res.status(400).json({
        error: `Unsupported file type: ${mimetype}. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`
      });
    }

    if (size > 15 * 1024 * 1024) {
      return res.status(400).json({ error: 'File size exceeds maximum limit of 15MB' });
    }

    const pinataHeaders = getPinataAuthHeaders();
    if (!pinataHeaders) {
      if (isProduction()) {
        console.error('[IPFS Upload] No Pinata credentials configured (PINATA_JWT).');
        return res.status(503).json({ error: 'Uploads are temporarily unavailable', code: 'UPLOADS_NOT_CONFIGURED' });
      }
      // Local development only: pretend to pin so the UI can be exercised.
      const mockHash = `QmSimulated_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      return res.status(200).json({
        success: true,
        ipfsHash: mockHash,
        gatewayUrl: `${getSafeGatewayBase()}/ipfs/${mockHash}`,
        size,
        timestamp: new Date().toISOString(),
        mode: 'simulated_dev'
      });
    }

    const isImage = mimetype.startsWith('image/');
    if (isImage && !JIGSAWSTACK_API_KEY && isProduction() && !nsfwFailOpen()) {
      console.error('[IPFS Upload] JIGSAWSTACK_API_KEY missing in production: refusing image uploads.');
      return res.status(503).json({ error: 'Content moderation is unavailable, please try again later', code: 'MODERATION_UNAVAILABLE' });
    }

    // 1. Pin to Pinata
    const formData = new FormData();
    formData.append('file', new Blob([buffer], { type: mimetype }), originalname || 'upload.bin');
    formData.append('pinataMetadata', JSON.stringify({
      name: `socio3_${Date.now()}_${originalname || 'file'}`,
      keyvalues: { platform: 'socio3', uploader: req.user?.userId || 'unknown' }
    }));
    formData.append('pinataOptions', JSON.stringify({ cidVersion: 0 }));

    const pinataRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: pinataHeaders,
      body: formData
    });

    if (!pinataRes.ok) {
      console.error('[IPFS Upload] Pinata API error:', pinataRes.status, await pinataRes.text());
      return res.status(502).json({ error: 'Failed to pin file to IPFS' });
    }

    const pinataData = await pinataRes.json();
    const ipfsHash = pinataData.IpfsHash;

    // 2. Moderate images (fail closed unless NSFW_FAIL_OPEN=true)
    if (isImage && JIGSAWSTACK_API_KEY) {
      const verdict = await checkNsfw(ipfsHash);

      if (verdict.safe === false) {
        await unpinFromPinata(ipfsHash);
        return res.status(422).json({
          error: 'Upload rejected: Inappropriate or NSFW content detected',
          code: 'NSFW_DETECTED'
        });
      }

      if (verdict.error) {
        console.warn(`[IPFS Upload] NSFW check could not run for ${ipfsHash}: ${verdict.error}`);
        if (!nsfwFailOpen()) {
          await unpinFromPinata(ipfsHash);
          return res.status(503).json({
            error: 'Content moderation is unavailable, please try again later',
            code: 'MODERATION_UNAVAILABLE'
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      ipfsHash,
      gatewayUrl: `${getSafeGatewayBase()}/ipfs/${ipfsHash}`,
      size: pinataData.PinSize || size,
      timestamp: pinataData.Timestamp || new Date().toISOString()
    });
  } catch (err) {
    console.error('[IPFS Upload] Handler error:', err.message);
    return res.status(500).json({ error: 'Failed to process and upload file' });
  }
});


export default router;
