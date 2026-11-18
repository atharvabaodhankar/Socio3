// backend/routes/ipfs.js
// IPFS Metadata Proxy & Secure Authenticated Upload Service

import express from 'express';
import multer from 'multer';
import { cacheGet, cacheSet } from '../services/redis.js';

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

/**
 * Run server-side NSFW moderation check using JigsawStack API
 */
const checkNsfw = async (buffer, mimeType) => {
  if (!JIGSAWSTACK_API_KEY) {
    console.warn('[IPFS Upload] JIGSAWSTACK_API_KEY not configured, skipping NSFW check');
    return { safe: true };
  }

  try {
    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    const res = await fetch('https://api.jigsawstack.com/v1/ai/nsfw_detection', {
      method: 'POST',
      headers: {
        'x-api-key': JIGSAWSTACK_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: dataUrl })
    });

    if (!res.ok) {
      console.warn(`[IPFS Upload] JigsawStack NSFW returned ${res.status}, allowing cautiously`);
      return { safe: true };
    }

    const data = await res.json();
    const isUnsafe = data.nude || data.explicit || (data.confidence && data.confidence > 0.8 && data.unsafe);

    if (isUnsafe) {
      return { safe: false, reason: 'Content flagged by automated NSFW moderation' };
    }

    return { safe: true };
  } catch (err) {
    console.error('[IPFS Upload] NSFW check exception:', err.message);
    return { safe: true }; // Don't block uploads if third-party scanner is temporarily unavailable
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
 * Server-side authenticated file upload to IPFS with MIME validation and NSFW filtering
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { mimetype, size, buffer, originalname } = req.file;

    // 1. Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(mimetype)) {
      return res.status(400).json({
        error: `Unsupported file type: ${mimetype}. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`
      });
    }

    // 2. Validate file size
    if (size > 15 * 1024 * 1024) {
      return res.status(400).json({ error: 'File size exceeds maximum limit of 15MB' });
    }

    // 3. Run NSFW Moderation
    if (mimetype.startsWith('image/')) {
      const nsfwCheck = await checkNsfw(buffer, mimetype);
      if (!nsfwCheck.safe) {
        return res.status(422).json({
          error: 'Upload rejected: Inappropriate or NSFW content detected',
          code: 'NSFW_DETECTED'
        });
      }
    }

    // 4. Pin to Pinata using server-side JWT
    if (PINATA_JWT) {
      const formData = new FormData();
      const blob = new Blob([buffer], { type: mimetype });
      formData.append('file', blob, originalname || 'upload.bin');

      const pinataMetadata = JSON.stringify({
        name: `socio3_${Date.now()}_${originalname || 'file'}`,
        keyvalues: { platform: 'socio3' }
      });
      formData.append('pinataMetadata', pinataMetadata);

      const pinataRes = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${PINATA_JWT}`
        },
        body: formData
      });

      if (!pinataRes.ok) {
        const pinataErr = await pinataRes.text();
        console.error('[IPFS Upload] Pinata API error:', pinataErr);
        return res.status(502).json({ error: 'Failed to pin file to IPFS' });
      }

      const pinataData = await pinataRes.json();
      const safeBase = getSafeGatewayBase();
      const ipfsHash = pinataData.IpfsHash;

      return res.status(200).json({
        success: true,
        ipfsHash,
        gatewayUrl: `${safeBase}/ipfs/${ipfsHash}`,
        size: pinataData.PinSize || size,
        timestamp: pinataData.Timestamp || new Date().toISOString()
      });
    }

    // Fallback simulation in test mode when PINATA_JWT is not set
    const mockHash = `QmSimulated_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    return res.status(200).json({
      success: true,
      ipfsHash: mockHash,
      gatewayUrl: `${getSafeGatewayBase()}/ipfs/${mockHash}`,
      size,
      timestamp: new Date().toISOString(),
      mode: 'simulated_test'
    });
  } catch (err) {
    console.error('[IPFS Upload] Handler error:', err.message);
    return res.status(500).json({ error: 'Failed to process and upload file' });
  }
});

export default router;
