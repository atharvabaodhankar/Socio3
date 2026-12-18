> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# Socio3 — Dedicated Backend Server
> Context document for antigravity. Read every section before writing a single line of code.

---

## 1. Why a Dedicated Backend (Not Serverless)

The previous plan used Vercel serverless functions. Atharva rejected this. Here's why the dedicated backend is better:

| | Serverless | Dedicated Backend |
|---|---|---|
| Redis connection | REST-only, reconnects every call | Persistent `ioredis` connection, fast |
| Cold starts | 300-500ms on first request | Always warm |
| Expandability | One function = one file | Full Express app, add routes freely |
| Faucet security | Still needs a proxy | Faucet moves here too, password gone from frontend |
| Local dev | Needs Vercel CLI | Just `node server.js` |
| Cost | Free on Vercel | Free on Railway |

The backend lives in a `backend/` folder at the repo root. It is a standard **Node.js + Express** server deployed on **Railway** (free tier, always-on).

---

## 2. Two Problems This Backend Solves

### Problem 1 — IPFS is slow on every page load (the Redis problem)

Every time any page loads, `enrichPosts()` in `usePosts.js` and `useFeed.js` calls `fetchPostMetadata(hash)` for each post. That's 20 fetch calls to the Pinata gateway per page load. IPFS content is **immutable** — the same hash always returns the same content forever. There is no reason to fetch it more than once.

```
Current flow (broken):
User loads Explore → 20 × fetchPostMetadata() → 20 × Pinata gateway fetch
                   → 800ms - 3000ms per fetch, parallel
                   → Page ready: 3-8 seconds

User reloads page → same 20 fetches again → same wait → nothing remembered

Fixed flow (with Redis):
User loads Explore → 20 × GET /api/ipfs/:hash → backend checks Redis
  Cache HIT  → returns in ~5ms
  Cache MISS → fetches IPFS once → stores in Redis (7 day TTL) → returns
→ Page ready: first load ~1.5s, repeat loads ~65ms
```

### Problem 2 — Faucet password is exposed in the browser bundle (the security problem)

Currently in `frontend/.env`:
```
VITE_FAUCET_MASTER_PASSWORD=<faucet-master-password>
```

Any `VITE_` prefixed variable gets **inlined into the compiled JS bundle** by Vite. Anyone who opens DevTools → Sources → `index.js` and searches for `<faucet-master-password>` will find it instantly. They can then call the faucet endpoint directly and drain it.

The backend fixes this by moving the faucet call server-side. The frontend sends the user's address to the backend. The backend adds the password (from its own environment, never exposed) and calls the external faucet. Password never touches the browser.

---

## 3. Full Architecture After This Implementation

```
┌──────────────────────────────────────────────────────────────────┐
│                     React Frontend (Vite)                         │
│                                                                    │
│  Blockchain WRITES  ──────────────────► Polygon Amoy Contracts   │
│  Blockchain READS   ──────────────────► The Graph (GraphQL)      │
│  Real-time features ──────────────────► Firebase Firestore       │
│  IPFS metadata      ──────────────────► Backend /api/ipfs/:hash  │
│  Faucet requests    ──────────────────► Backend /api/faucet      │
└───────────────────────────┬──────────────────────────────────────┘
                             │ HTTP (VITE_SERVER_URL)
                             ▼
┌────────────────────────────────────────┐
│     Node.js + Express Backend          │
│     (Railway, always-on, free tier)    │
│                                        │
│  GET  /api/ipfs/:hash  → Redis → IPFS  │
│  POST /api/faucet      → faucet API    │
│  GET  /health          → status check  │
└──────────────────────┬─────────────────┘
                        │
              ┌─────────┴──────────┐
              ▼                    ▼
      Upstash Redis          External Faucet API
      (ipfs cache)           (password server-side)
```

---

## 4. Project Structure

```
socio3/                          ← repo root
├── backend/                     ← CREATE THIS ENTIRE FOLDER
│   ├── package.json
│   ├── server.js                ← Express app entry point
│   ├── routes/
│   │   ├── ipfs.js              ← GET /api/ipfs/:hash (Redis + IPFS)
│   │   └── faucet.js            ← POST /api/faucet (proxies faucet with password)
│   ├── services/
│   │   └── redis.js             ← Redis client (ioredis, persistent connection)
│   ├── .env                     ← backend secrets (never committed)
│   ├── .env.example             ← template (committed)
│   └── .gitignore
├── frontend/
│   ├── .env                     ← UPDATE: remove VITE_FAUCET_MASTER_PASSWORD
│   └── src/
│       ├── config/
│       │   └── pinata.js        ← UPDATE: fetchPostMetadata hits backend
│       └── services/
│           └── faucetService.js ← UPDATE: remove MASTER_PASSWORD, call backend
└── vercel.json                  ← no changes needed (backend is separate)
```

---

## 5. Backend Files — Write These Exactly

### File 1: `backend/package.json`

```json
{
  "name": "socio3-backend",
  "version": "1.0.0",
  "description": "Socio3 backend server — IPFS cache + faucet proxy",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "ioredis": "^5.3.2",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1",
    "node-fetch": "^3.3.2"
  },
  "devDependencies": {
    "nodemon": "^3.0.2"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

---

### File 2: `backend/.env.example`

```bash
# Server
PORT=3001

# Upstash Redis
# Get from: upstash.com → your database → REST API section
UPSTASH_REDIS_REST_URL=https://YOUR_DB_NAME.upstash.io
UPSTASH_REDIS_REST_TOKEN=YOUR_TOKEN_HERE

# Pinata Gateway (same values as frontend — needed for server-side IPFS fetches)
PINATA_GATEWAY_URL=https://your-gateway.mypinata.cloud
PINATA_GATEWAY_TOKEN=your_gateway_token

# Faucet — this password NEVER goes in frontend .env
FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet
FAUCET_MASTER_PASSWORD=your_master_password_here

# Frontend origin for CORS (your Vercel deployment URL)
FRONTEND_ORIGIN=https://your-socio3-app.vercel.app
```

> The actual `backend/.env` is never committed. Copy this file, rename to `.env`, fill in real values.

---

### File 3: `backend/.gitignore`

```
node_modules/
.env
```

---

### File 4: `backend/services/redis.js`

```javascript
// backend/services/redis.js
// Persistent Redis client using ioredis
//
// Why ioredis over the Upstash REST API?
// ioredis maintains a persistent TCP connection to Redis.
// The Upstash REST API creates a new HTTP connection per call.
// For a server that handles many requests, persistent connection = much faster.
//
// Upstash supports standard Redis protocol (not just REST), so ioredis works fine.

import Redis from 'ioredis';

let client = null;

export const getRedisClient = () => {
  if (client) return client;

  const url  = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn('[Redis] UPSTASH_REDIS_REST_URL or TOKEN not set — caching disabled');
    return null;
  }

  // Upstash Redis connection via ioredis
  // URL format for ioredis: rediss://:TOKEN@HOST:6380
  // We parse the REST URL to build the ioredis connection string
  try {
    const host = new URL(url).hostname;

    client = new Redis({
      host,
      port: 6380,
      password: token,
      tls: {},                    // Upstash requires TLS
      lazyConnect: false,
      retryStrategy: (times) => {
        if (times > 3) return null; // Stop retrying after 3 attempts
        return Math.min(times * 200, 1000);
      },
      maxRetriesPerRequest: 2,
    });

    client.on('connect', () => console.log('[Redis] Connected to Upstash'));
    client.on('error', (err) => console.error('[Redis] Error:', err.message));

    return client;
  } catch (err) {
    console.error('[Redis] Failed to initialize client:', err.message);
    return null;
  }
};

export const cacheGet = async (key) => {
  const redis = getRedisClient();
  if (!redis) return null;

  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    console.error('[Redis] GET failed:', err.message);
    return null;
  }
};

export const cacheSet = async (key, value, ttlSeconds) => {
  const redis = getRedisClient();
  if (!redis) return false;

  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return true;
  } catch (err) {
    console.error('[Redis] SET failed:', err.message);
    return false;
  }
};
```

---

### File 5: `backend/routes/ipfs.js`

```javascript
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
```

---

### File 6: `backend/routes/faucet.js`

```javascript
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
```

---

### File 7: `backend/server.js`

```javascript
// backend/server.js
// Socio3 Backend Server
//
// Services:
//   GET  /api/ipfs/:hash  — IPFS metadata with Redis cache
//   POST /api/faucet      — Faucet proxy (password stays server-side)
//   GET  /api/faucet/status
//   GET  /health          — health check for Railway
//
// Deploy: Railway (free tier, always-on)
// Local:  node server.js  (or: npm run dev for nodemon)

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import ipfsRouter from './routes/ipfs.js';
import faucetRouter from './routes/faucet.js';
import { getRedisClient } from './services/redis.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ───────────────────────────────────────────────────────────────

// CORS — allow frontend origin only
// In development: also allow localhost:5173 (Vite default)
const allowedOrigins = [
  process.env.FRONTEND_ORIGIN,           // production Vercel URL
  'http://localhost:5173',                // Vite dev server
  'http://localhost:3000',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check — Railway uses this to confirm the server is running
app.get('/health', (req, res) => {
  const redis = getRedisClient();
  res.status(200).json({
    status: 'ok',
    service: 'socio3-backend',
    redis: redis ? 'connected' : 'disabled',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/ipfs',   ipfsRouter);
app.use('/api/faucet', faucetRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[Server] Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[Server] Socio3 backend running on port ${PORT}`);
  console.log(`[Server] Health: http://localhost:${PORT}/health`);
  // Initialize Redis connection on startup
  getRedisClient();
});
```

---

## 6. Frontend Changes — 3 Files

### `frontend/src/config/pinata.js` — replace `fetchPostMetadata` only

Find the existing `fetchPostMetadata` function and replace it entirely. Everything else in `pinata.js` stays untouched.

```javascript
// Replace the fetchPostMetadata function with this:
export const fetchPostMetadata = async (metadataHash) => {
  if (!metadataHash) return null;

  // SERVER_URL is the backend address
  // Dev:  http://localhost:3001  (set in frontend/.env as VITE_SERVER_URL)
  // Prod: https://your-backend.up.railway.app
  const serverUrl = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

  try {
    const response = await fetch(
      `${serverUrl}/api/ipfs/${encodeURIComponent(metadataHash)}`,
      { signal: AbortSignal.timeout(12000) }
    );

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const metadata = await response.json();

    // Log cache status in development
    if (import.meta.env.DEV) {
      const status = metadata.cached ? 'HIT' : 'MISS';
      console.debug(`[IPFS Cache] ${status} — ${metadataHash.slice(0, 12)}...`);
    }

    return metadata;

  } catch (err) {
    console.warn('[fetchPostMetadata] Backend unavailable, falling back to direct IPFS:', err.message);

    // Graceful degradation — if backend is down, hit IPFS directly
    // Page still works, just without the cache
    try {
      const directResponse = await fetchFromIPFS(metadataHash);
      if (!directResponse.ok) throw new Error(`IPFS returned ${directResponse.status}`);

      const contentType = directResponse.headers.get('content-type') || '';
      if (contentType.startsWith('image/')) {
        return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
      }

      const text = await directResponse.text();
      if (text.trim().startsWith('{')) {
        return { ...JSON.parse(text), isDirectImage: false };
      }

      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };

    } catch (fallbackErr) {
      console.error('[fetchPostMetadata] Direct IPFS also failed:', fallbackErr.message);
      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
    }
  }
};
```

---

### `frontend/src/services/faucetService.js` — remove the password

```javascript
// frontend/src/services/faucetService.js
// Faucet service — calls the backend, which holds the master password.
// MASTER_PASSWORD is no longer referenced here at all.

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const requestTestPOLAdmin = async (address) => {
  try {
    console.log(`[Faucet] Requesting test POL for: ${address}`);

    const response = await fetch(`${SERVER_URL}/api/faucet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address })
      // No password here — backend adds it server-side
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Faucet request failed');
    }

    console.log('[Faucet] Success:', data);
    return {
      success: true,
      transactionHash: data.transactionHash,
      amount: data.amount,
      explorerUrl: data.explorerUrl,
      message: data.message,
      currency: data.currency
    };
  } catch (error) {
    console.error('[Faucet] Error:', error.message);
    return { success: false, error: error.message };
  }
};

export const checkFaucetStatus = async () => {
  try {
    const response = await fetch(`${SERVER_URL}/api/faucet/status`);
    return await response.json();
  } catch (error) {
    console.error('[Faucet] Status check failed:', error);
    return null;
  }
};

// Check if user needs POL (balance < 0.01 POL)
// This stays in the frontend — it only reads balance, no secret needed
export const checkUserNeedsPOL = async (provider, address) => {
  try {
    const balance = await provider.getBalance(address);
    const balanceInEth = parseFloat(balance.toString()) / 1e18;
    console.log(`[Faucet] User balance: ${balanceInEth} POL`);
    return balanceInEth < 0.01;
  } catch (error) {
    console.error('[Faucet] Balance check failed:', error);
    return true;
  }
};
```

---

### `frontend/.env` — remove the exposed password

```bash
# REMOVE this line entirely:
# VITE_FAUCET_MASTER_PASSWORD=<faucet-master-password>    ← DELETE THIS

# REMOVE this line (no longer needed, faucet URL is in backend .env now):
# VITE_FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet   ← DELETE THIS

# KEEP/UPDATE this line (backend URL):
VITE_SERVER_URL=http://localhost:3001          # dev
# For production after Railway deploy, change to:
# VITE_SERVER_URL=https://your-app.up.railway.app

# Everything else stays exactly the same
```

---

## 7. Backend `.env` (Create This File — Never Commit)

```bash
# backend/.env
PORT=3001

# Upstash Redis
UPSTASH_REDIS_REST_URL=https://YOUR_DB.upstash.io
UPSTASH_REDIS_REST_TOKEN=YOUR_TOKEN_HERE

# Pinata (copy from frontend/.env — same values, without VITE_ prefix)
PINATA_GATEWAY_URL=https://blue-high-amphibian-117.mypinata.cloud
PINATA_GATEWAY_TOKEN=<pinata-gateway-token>

# Faucet (move from frontend/.env — password lives here now)
FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet
FAUCET_MASTER_PASSWORD=<faucet-master-password>

# CORS — your Vercel frontend URL (no trailing slash)
FRONTEND_ORIGIN=https://your-socio3-app.vercel.app
```

---

## 8. Setup — Upstash (Atharva Does This Manually)

1. Go to **[upstash.com](https://upstash.com)** → sign up free (GitHub login works)
2. Click **"Create Database"**
3. Settings:
   - Name: `socio3-cache`
   - Type: **Regional** (free tier)
   - Region: **US-East-1**
4. Click Create
5. On the database detail page → scroll to **"Connect to your database"** → click **"ioredis"** tab
6. Copy the connection details shown — you need the **host** and **password**
7. Also copy `UPSTASH_REDIS_REST_URL` from the REST API tab (used in `.env`)
8. Also copy `UPSTASH_REDIS_REST_TOKEN` from the REST API tab

Put these into `backend/.env`.

---

## 9. Deploy to Railway (Atharva Does This After Testing Locally)

1. Go to **[railway.app](https://railway.app)** → sign up free (GitHub login)
2. New Project → **Deploy from GitHub repo**
3. Select the Socio3 repo
4. Railway will detect it's a Node.js project
5. In project settings → **Root Directory** → set to `backend`
6. In project settings → **Start Command** → set to `npm start`
7. In project settings → **Environment Variables** → add all variables from `backend/.env`:
   ```
   PORT                      = 3001
   UPSTASH_REDIS_REST_URL    = https://...
   UPSTASH_REDIS_REST_TOKEN  = ...
   PINATA_GATEWAY_URL        = ...
   PINATA_GATEWAY_TOKEN      = ...
   FAUCET_API_URL            = ...
   FAUCET_MASTER_PASSWORD    = ...
   FRONTEND_ORIGIN           = https://your-app.vercel.app
   ```
8. Deploy
9. Railway gives you a URL like `https://socio3-backend-production.up.railway.app`
10. Update `VITE_SERVER_URL` in `frontend/.env` and Vercel dashboard to this URL

---

## 10. Local Development Setup

```bash
# Terminal 1 — Start backend
cd backend
npm install
cp .env.example .env    # fill in your values
npm run dev             # nodemon watches for changes
# → Backend running at http://localhost:3001

# Terminal 2 — Start frontend
cd frontend
npm run dev
# → Frontend at http://localhost:5173
# VITE_SERVER_URL=http://localhost:3001 in frontend/.env
# Frontend calls backend, backend calls Redis + IPFS
```

Test the backend directly:
```bash
# Health check
curl http://localhost:3001/health

# IPFS cache test (use a real hash from your posts)
curl http://localhost:3001/api/ipfs/QmYourHashHere

# Second call — should show X-Cache: HIT
curl -v http://localhost:3001/api/ipfs/QmYourHashHere 2>&1 | grep "X-Cache"

# Faucet test
curl -X POST http://localhost:3001/api/faucet \
  -H "Content-Type: application/json" \
  -d '{"address": "0xYourWalletAddress"}'
```

---

## 11. File Change Summary

```
CREATE (entire new folder):
  backend/
    package.json
    server.js
    .env                  ← not committed, fill manually
    .env.example          ← committed, template
    .gitignore
    routes/
      ipfs.js
      faucet.js
    services/
      redis.js

UPDATE (frontend files):
  frontend/src/config/pinata.js         ← replace fetchPostMetadata only
  frontend/src/services/faucetService.js ← remove password, call backend
  frontend/.env                          ← remove VITE_FAUCET_MASTER_PASSWORD

DO NOT TOUCH:
  frontend/src/hooks/usePosts.js         ← calls fetchPostMetadata, no change
  frontend/src/hooks/useFeed.js          ← same
  frontend/src/hooks/useTrending.js      ← same
  frontend/src/hooks/useWelcomeGift.js   ← calls requestTestPOLAdmin, no change
  frontend/src/services/graphService.js  ← no change
  All contract write functions           ← no change
  Firebase services                      ← no change
  vercel.json                            ← no change
  contracts/                             ← no change
```

---

## 12. Security Improvements This Delivers

| Before | After |
|---|---|
| `VITE_FAUCET_MASTER_PASSWORD=<faucet-master-password>` in browser bundle | Password only in `backend/.env`, never sent to browser |
| Anyone can extract password from DevTools | Backend is the only thing that knows the password |
| No rate limiting on faucet | 1 request per address per 24 hours enforced in Redis |
| Pinata gateway token in VITE_ var (somewhat exposed) | Same — left as-is (lower risk, read-only token) |

---

## 13. Verification Checklist After Implementation

```
Local:
  □ cd backend && npm install — no errors
  □ npm run dev — server starts on port 3001
  □ GET /health returns { status: "ok", redis: "connected" }
  □ GET /api/ipfs/:hash returns metadata (first call: MISS)
  □ GET /api/ipfs/:hash second call — X-Cache: HIT in response headers
  □ POST /api/faucet with valid address — success response
  □ POST /api/faucet same address again — 429 rate limit error
  □ Frontend (npm run dev in frontend/) loads posts correctly
  □ Posts show correct captions and images (IPFS content loading)
  □ No VITE_FAUCET_MASTER_PASSWORD anywhere in browser bundle

Railway:
  □ Backend deployed, Railway URL obtained
  □ VITE_SERVER_URL updated in frontend/.env and Vercel dashboard
  □ GET https://your-backend.up.railway.app/health responds correctly
  □ Frontend on Vercel loads posts, images, captions correctly
  □ Upstash dashboard shows ipfs:Qm... keys populating

Security:
  □ grep -r "<faucet-master-password>" frontend/ — returns nothing
  □ grep -r "FAUCET_MASTER_PASSWORD" frontend/ — returns nothing
  □ frontend/.env has no VITE_FAUCET_MASTER_PASSWORD line
```

---

*Document prepared based on full Socio3 codebase analysis (April 2026).*
*Stack: Node.js + Express backend, Upstash Redis via ioredis, Railway deployment.*
