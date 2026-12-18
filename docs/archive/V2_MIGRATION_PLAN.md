> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# SOCIO3 V2 — MASTER MIGRATION DOCUMENT
> Context file for antigravity. Read every section before writing a single line of code.
> This document is the single source of truth for the Socio3 V1 → V2 migration.

---

## 0. RULES BEFORE YOU START

```
RULE 1 — Never break V1 while building V2.
         Every phase ends with a working, testable state.
         If a phase breaks the app, roll it back before proceeding.

RULE 2 — Contract WRITES never change.
         createPost(), likePost(), followUser(), tipPost(), createProfile()
         all stay exactly as they are. Only the AUTH and READ layers change.

RULE 3 — Firebase stays for real-time.
         Comments, chat, presence, notifications — untouched.

RULE 4 — IPFS/Pinata stays for media.
         Post images and profile pictures still go to Pinata.
         The Graph stores only the ipfsHash, not the content.

RULE 5 — Do not use sendTransaction() for contract calls. Use writeContract().
         sendTransaction silently erases ABI args and sends empty calldata.

RULE 6 — Do not query events with eth_getLogs / getLogs / getContractEvents.
         These hit RPC block range limits on Polygon Amoy (10 blocks on Alchemy free tier).
         The Graph replaces all event-based reads.

RULE 7 — Pass paymaster: pimlicoClient directly to createSmartAccountClient.
         Do NOT write custom getPaymasterStubData / getPaymasterData blocks.
         The SDK handles stubs natively. Custom stubs break simulation.

RULE 8 — Always null-check smartAccountClient before any transaction.
         Privy sessions expire. Guard every send call.

RULE 9 — Polyfills (Buffer, process) must be the first two lines of main.jsx.
         Before ANY other import. If they come after, viem breaks.

RULE 10 — Test each phase locally before deploying to Vercel/Railway.
          The checklist at the end of each phase must pass before moving to the next.
```

---

## 1. PROJECT BASELINE (V1 State)

### What V1 is right now

```
Frontend:    React 19 + Vite
Styling:     Tailwind CSS v4
Auth:        MetaMask wallet-based (EIP-1193, no email/password)
Blockchain:  Polygon Amoy testnet (chainId: 80002)
Library:     Ethers.js v6
RPC:         Infura / public Amoy RPC
Contracts:   3 Solidity contracts (see below)
Storage:     IPFS via Pinata (post images, profile pics, metadata JSON)
Real-time:   Firebase Firestore (comments, chat, presence, notifications)
Reads:       getAllPosts() from contract — loads entire blockchain, 10-30s at scale
Feed:        N separate isFollowing() RPC calls per author — breaks at scale
Indexing:    queryFilterChunked() with eth_getLogs — rate-limited on Amoy
Faucet:      VITE_FAUCET_MASTER_PASSWORD in frontend .env — exposed in browser bundle
IPFS cache:  None — 20 Pinata fetches per page load, 3-8 seconds
Backend:     None — serverless Vercel functions only
Deployment:  Frontend on Vercel
```

### Deployed Contracts (Polygon Amoy — DO NOT CHANGE ADDRESSES)

```
Network:         Polygon Amoy (chainId: 80002)
Deployment Block: ~14000000

PostContract:    0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4
SocialContract:  0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E
ProfileContract: 0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b
```

### Contract Events (what The Graph indexes)

```solidity
// PostContract
event PostCreated(uint256 indexed postId, address indexed author, string ipfsHash, uint256 timestamp);
event PostReported(uint256 indexed postId, address indexed reporter, uint8 reportType, string reason);
event PostRemoved(uint256 indexed postId, address indexed author, string reason);

// SocialContract
event UserFollowed(address indexed follower, address indexed followed);
event UserUnfollowed(address indexed follower, address indexed unfollowed);
event PostLiked(uint256 indexed postId, address indexed liker);
event PostUnliked(uint256 indexed postId, address indexed unliker);
event PostTipped(uint256 indexed postId, address indexed tipper, address indexed recipient, uint256 amount);

// ProfileContract
event ProfileCreated(address indexed user, string ipfsHash, string username, uint256 timestamp);
event ProfileUpdated(address indexed user, string ipfsHash, uint256 timestamp);
event UsernameChanged(address indexed user, string oldUsername, string newUsername);
```

---

## 2. V2 TARGET STATE

### What V2 adds on top of V1

```
Auth:         Privy (Google login + email login + embedded wallets)
              MetaMask support kept as fallback for existing users
Wallets:      Embedded wallets — users never need MetaMask, seed phrases, or RPC setup
Gas:          ERC-4337 Account Abstraction (Pimlico bundler + paymaster)
              All social actions (post, like, follow, unfollow, update profile, report) = gasless
              Tips remain real POL transfers (paymaster only covers gas, not the tip amount)
Reads:        The Graph (GraphQL) replaces all getAllPosts() / eth_getLogs reads
              Feed loads in ~50ms instead of 10-30 seconds
Backend:      Node.js + Express on Railway (persistent, always-on)
              Redis cache (Upstash) for IPFS metadata — repeat loads in ~65ms
              Faucet proxy — password moves server-side, never exposed to browser
Stack:        Privy + Permissionless + Pimlico + viem (replaces ethers.js for smart accounts)
              Ethers.js v6 kept for tip reads and anything not going through smart account
```

### V2 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                       REACT FRONTEND (Vite)                      │
│                                                                   │
│  Auth:        Privy (Google / Email / Embedded Wallet)           │
│  Writes:      Smart Account Client → Pimlico Bundler → Amoy      │
│  Reads:       GraphQL → The Graph → Indexed contract events      │
│  Real-time:   Firebase Firestore (unchanged)                     │
│  Media:       IPFS via Pinata (unchanged)                        │
│  IPFS cache:  Backend /api/ipfs/:hash → Redis → Pinata           │
│  Faucet:      Backend /api/faucet (password never in frontend)   │
└──────────────────────────┬──────────────────────────────────────┘
                            │ HTTP
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              Node.js + Express Backend (Railway)                  │
│                                                                   │
│  GET  /api/ipfs/:hash   →  Redis check → Pinata gateway          │
│  POST /api/faucet       →  Rate limit (Redis) → Faucet API       │
│  GET  /health           →  Status check                          │
└──────────────────┬──────────────────────────────────────────────┘
                    │
          ┌─────────┴──────────┐
          ▼                    ▼
  Upstash Redis          Polygon Amoy
  (IPFS cache,           Smart Contracts
   faucet rate limit)    (writes via ERC-4337)
```

---

## 3. MIGRATION PHASES — OVERVIEW

```
Phase 0 — Branch setup (5 min)
Phase 1 — Backend server + Redis + IPFS cache (no auth change yet)
Phase 2 — The Graph integration (replace getAllPosts / eth_getLogs reads)
Phase 3 — Privy auth layer (add Google/email login alongside MetaMask)
Phase 4 — ERC-4337 smart accounts + Pimlico gasless transactions
Phase 5 — Remove MetaMask dependency (embedded wallet is now primary)
Phase 6 — Final cleanup, env vars, deploy
```

Each phase is independent and testable. V1 functionality must remain intact after each phase.

---

## 4. PHASE 0 — BRANCH SETUP

### Steps

```bash
# On main branch (V1 stable)
git checkout main
git pull origin main

# Create V2 branch
git checkout -b v2
git push -u origin v2

# Verify repo structure
ls
# Expected:
# frontend/   contracts/   README.md   vercel.json   (etc.)
```

### Checklist

```
□ v2 branch exists on GitHub
□ main branch untouched
□ Local dev on v2 branch
```

---

## 5. PHASE 1 — BACKEND SERVER (Redis + IPFS Cache + Faucet Proxy)

### What this phase solves

```
Problem 1: IPFS fetches on every page load (3-8 seconds)
Fix:       Backend caches IPFS metadata in Redis with 7-day TTL
           Repeat loads: ~65ms instead of 3-8 seconds

Problem 2: VITE_FAUCET_MASTER_PASSWORD is exposed in browser bundle
Fix:       Password moves to backend .env — never sent to browser
           Backend rate-limits faucet: 1 request per address per 24 hours
```

### Folder structure to create

```
socio3/
└── backend/                  ← CREATE this entire folder
    ├── package.json
    ├── server.js
    ├── .env                  ← NEVER commit — fill manually
    ├── .env.example          ← commit this (template)
    ├── .gitignore
    ├── routes/
    │   ├── ipfs.js
    │   └── faucet.js
    └── services/
        └── redis.js
```

### backend/package.json

```json
{
  "name": "socio3-backend",
  "version": "2.0.0",
  "description": "Socio3 V2 backend — IPFS Redis cache + faucet proxy",
  "main": "server.js",
  "type": "module",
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

### backend/server.js

```javascript
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import ipfsRoutes from './routes/ipfs.js';
import faucetRoutes from './routes/faucet.js';
import { getRedisClient } from './services/redis.js';

const app = express();
const PORT = process.env.PORT || 3001;

// CORS — allow frontend origin
app.use(cors({
  origin: [
    process.env.FRONTEND_ORIGIN,
    'http://localhost:5173',
    'http://localhost:3000',
  ].filter(Boolean),
  methods: ['GET', 'POST'],
  credentials: true,
}));

app.use(express.json());

// Routes
app.use('/api/ipfs', ipfsRoutes);
app.use('/api/faucet', faucetRoutes);

// Health check
app.get('/health', async (req, res) => {
  const redis = getRedisClient();
  let redisStatus = 'disconnected';
  if (redis) {
    try {
      await redis.ping();
      redisStatus = 'connected';
    } catch {
      redisStatus = 'error';
    }
  }
  res.json({
    status: 'ok',
    redis: redisStatus,
    timestamp: new Date().toISOString(),
    version: '2.0.0',
  });
});

app.listen(PORT, () => {
  console.log(`[Server] Socio3 V2 backend running on port ${PORT}`);
});
```

### backend/services/redis.js

```javascript
import Redis from 'ioredis';

let client = null;

export const getRedisClient = () => {
  if (client) return client;

  const url   = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn('[Redis] Env vars not set — caching disabled');
    return null;
  }

  try {
    const host = new URL(url).hostname;

    client = new Redis({
      host,
      port: 6380,
      password: token,
      tls: {},
      lazyConnect: false,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 1000);
      },
      maxRetriesPerRequest: 2,
    });

    client.on('connect', () => console.log('[Redis] Connected to Upstash'));
    client.on('error', (err) => console.error('[Redis] Error:', err.message));

    return client;
  } catch (err) {
    console.error('[Redis] Init failed:', err.message);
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

### backend/routes/ipfs.js

```javascript
import express from 'express';
import { cacheGet, cacheSet } from '../services/redis.js';

const router = express.Router();

const CACHE_TTL = 60 * 60 * 24 * 7; // 7 days
const PINATA_GATEWAY_URL   = process.env.PINATA_GATEWAY_URL;
const PINATA_GATEWAY_TOKEN = process.env.PINATA_GATEWAY_TOKEN;

const fetchFromIPFS = async (hash) => {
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
      console.warn('[IPFS] Pinata failed, using public:', err.message);
    }
  }
  return fetch(`https://ipfs.io/ipfs/${hash}`, { signal: AbortSignal.timeout(10000) });
};

const parseIPFSResponse = async (response, hash) => {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.startsWith('image/')) {
    const base = PINATA_GATEWAY_URL?.startsWith('http')
      ? PINATA_GATEWAY_URL : `https://${PINATA_GATEWAY_URL}`;
    const imageUrl = (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN)
      ? `${base}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`
      : `https://ipfs.io/ipfs/${hash}`;
    return { isDirectImage: true, imageUrl, caption: '', description: '' };
  }
  const text = await response.text();
  if (text.trim().startsWith('{')) {
    try { return { ...JSON.parse(text), isDirectImage: false }; } catch {}
  }
  return { isDirectImage: true, imageUrl: `https://ipfs.io/ipfs/${hash}`, caption: '', description: '' };
};

// GET /api/ipfs/:hash
router.get('/:hash', async (req, res) => {
  const { hash } = req.params;
  if (!hash || hash.length < 10) return res.status(400).json({ error: 'Invalid hash' });

  const cacheKey = `ipfs:${hash}`;
  try {
    const cached = await cacheGet(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json({ ...cached, cached: true });
    }
    res.setHeader('X-Cache', 'MISS');
    const ipfsResponse = await fetchFromIPFS(hash);
    if (!ipfsResponse.ok) return res.status(502).json({ error: 'IPFS fetch failed' });
    const metadata = await parseIPFSResponse(ipfsResponse, hash);
    cacheSet(cacheKey, metadata, CACHE_TTL).catch(console.error);
    return res.json({ ...metadata, cached: false });
  } catch (err) {
    console.error('[IPFS Route]', err.message);
    try {
      const fb = await fetchFromIPFS(hash);
      const metadata = await parseIPFSResponse(fb, hash);
      return res.json({ ...metadata, cached: false, source: 'fallback' });
    } catch (fbErr) {
      return res.status(500).json({ error: 'IPFS fetch failed', details: fbErr.message });
    }
  }
});

export default router;
```

### backend/routes/faucet.js

```javascript
import express from 'express';
import { cacheGet, cacheSet } from '../services/redis.js';

const router = express.Router();
const FAUCET_API_URL        = process.env.FAUCET_API_URL;
const FAUCET_MASTER_PASSWORD = process.env.FAUCET_MASTER_PASSWORD;
const RATE_LIMIT_TTL        = 60 * 60 * 24; // 24 hours

// POST /api/faucet
router.post('/', async (req, res) => {
  const { address } = req.body;
  if (!address || typeof address !== 'string' || !address.startsWith('0x'))
    return res.status(400).json({ error: 'Invalid wallet address' });
  if (!FAUCET_API_URL || !FAUCET_MASTER_PASSWORD)
    return res.status(500).json({ error: 'Faucet not configured' });

  const rateLimitKey = `faucet:ratelimit:${address.toLowerCase()}`;
  try {
    const recent = await cacheGet(rateLimitKey);
    if (recent) return res.status(429).json({
      error: 'Rate limit: address already received POL in last 24 hours',
      nextAvailableAt: recent.timestamp + RATE_LIMIT_TTL * 1000,
    });

    const faucetRes = await fetch(FAUCET_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, network: 'polygon', masterPassword: FAUCET_MASTER_PASSWORD }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await faucetRes.json();
    if (!faucetRes.ok) throw new Error(data.error || `Faucet ${faucetRes.status}`);

    cacheSet(rateLimitKey, { timestamp: Date.now() }, RATE_LIMIT_TTL).catch(console.error);
    console.log(`[Faucet] Sent POL to ${address}`);
    return res.json({ success: true, transactionHash: data.transactionHash, amount: data.amount });
  } catch (err) {
    console.error('[Faucet]', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/faucet/status
router.get('/status', (req, res) => {
  res.json({ configured: !!(FAUCET_API_URL && FAUCET_MASTER_PASSWORD) });
});

export default router;
```

### backend/.env.example

```bash
PORT=3001

# Upstash Redis — from upstash.com → your database → REST API tab
UPSTASH_REDIS_REST_URL=https://YOUR_DB.upstash.io
UPSTASH_REDIS_REST_TOKEN=YOUR_TOKEN_HERE

# Pinata — copy from frontend/.env (without VITE_ prefix)
PINATA_GATEWAY_URL=https://your-gateway.mypinata.cloud
PINATA_GATEWAY_TOKEN=your_gateway_token_here

# Faucet — password NEVER goes in frontend .env
FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet
FAUCET_MASTER_PASSWORD=your_master_password_here

# CORS — your Vercel frontend URL (no trailing slash)
FRONTEND_ORIGIN=https://your-socio3-app.vercel.app
```

### backend/.gitignore

```
node_modules/
.env
```

### Frontend changes for Phase 1

**frontend/src/config/pinata.js** — update fetchPostMetadata only:

```javascript
// REPLACE fetchPostMetadata with this — everything else in pinata.js stays the same
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const fetchPostMetadata = async (hash) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/ipfs/${hash}`);
    if (!response.ok) throw new Error(`Backend returned ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('[IPFS] Backend fetch failed, trying direct:', error);
    // Graceful fallback: try Pinata directly if backend is down
    const gatewayUrl = import.meta.env.VITE_PINATA_GATEWAY_URL;
    const gatewayToken = import.meta.env.VITE_PINATA_GATEWAY_TOKEN;
    if (gatewayUrl && gatewayToken) {
      const res = await fetch(`https://${gatewayUrl}/ipfs/${hash}?pinataGatewayToken=${gatewayToken}`);
      return await res.json();
    }
    throw error;
  }
};
```

**frontend/src/services/faucetService.js** — remove password, call backend:

```javascript
// REPLACE the requestTestPOLAdmin function with this
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export const requestTestPOLAdmin = async (address) => {
  try {
    const response = await fetch(`${SERVER_URL}/api/faucet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Faucet request failed');
    return { success: true, ...data };
  } catch (error) {
    console.error('[Faucet]', error.message);
    return { success: false, error: error.message };
  }
};

// Keep checkUserNeedsPOL as-is — it only reads balance, no secret needed
```

**frontend/.env — remove the exposed line:**

```bash
# DELETE this line:
# VITE_FAUCET_MASTER_PASSWORD=<faucet-master-password>

# DELETE this line (now in backend .env):
# VITE_FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet

# ADD this line:
VITE_SERVER_URL=http://localhost:3001
# For production after Railway deploy:
# VITE_SERVER_URL=https://your-app.up.railway.app

# Everything else stays exactly the same
```

### Phase 1 Test Checklist

```bash
# Terminal 1 — backend
cd backend && npm install
cp .env.example .env   # fill in Upstash + Pinata + faucet values
npm run dev
# → Server running on port 3001

# Terminal 2 — frontend
cd frontend && npm run dev
# → Frontend at localhost:5173

# Manual tests:
curl http://localhost:3001/health
# → { "status": "ok", "redis": "connected" }

curl http://localhost:3001/api/ipfs/QmYourRealHashHere
# First call: X-Cache: MISS
# Second call: X-Cache: HIT

curl -X POST http://localhost:3001/api/faucet \
  -H "Content-Type: application/json" \
  -d '{"address": "0xYourWalletAddress"}'
# → { success: true, transactionHash: "0x..." }

# In browser:
□ Home/Explore page loads
□ Posts show images and captions (IPFS content loading via backend)
□ Faucet button works
□ No VITE_FAUCET_MASTER_PASSWORD in browser DevTools Sources
□ grep -r "<faucet-master-password>" frontend/  → returns nothing
```

---

## 6. PHASE 2 — THE GRAPH INTEGRATION

### What this phase solves

```
Problem: getAllPosts() loads entire blockchain → 10-30 seconds at scale
         N separate isFollowing() calls → breaks at scale
         eth_getLogs / queryFilterChunked → rate-limited on Amoy

Fix:     The Graph Protocol indexes all contract events
         One GraphQL query returns paginated, sorted posts in ~50ms
         Following feed: one query with author filter
         Profile: one query for posts + follower/following counts
         Zero eth_getLogs calls for reads
```

### Pre-requisites (Atharva does manually before running this phase)

```
1. Login to thegraph.com/studio with MetaMask
2. Create subgraph: name = "socio3", network = "polygon-amoy"
3. Get Deploy Key from Studio dashboard
4. Get API Key from thegraph.com/studio/apikeys/socio3/
5. Install Graph CLI: npm install -g @graphprotocol/graph-cli
6. Run: graph auth --studio YOUR_DEPLOY_KEY
7. Run: graph init --studio socio3
   → when prompted for contract: paste PostContract address
   → select polygon-amoy network
   → start block: 14000000
8. This creates a socio3/ folder in repo root
```

### Subgraph files to write

#### socio3/schema.graphql

```graphql
type Post @entity {
  id: ID!
  author: User!
  ipfsHash: String!
  timestamp: BigInt!
  likesCount: BigInt!
  tipsTotal: BigDecimal!
  reportCount: BigInt!
  isRemoved: Boolean!
  removalReason: String
}

type User @entity {
  id: ID!
  posts: [Post!]! @derivedFrom(field: "author")
  followerCount: BigInt!
  followingCount: BigInt!
  tipsReceived: BigDecimal!
  ipfsHash: String
  username: String
  profileTimestamp: BigInt
}

type Follow @entity {
  id: ID!
  follower: User!
  following: User!
  timestamp: BigInt!
}

type Tip @entity {
  id: ID!
  post: Post!
  tipper: User!
  recipient: User!
  amount: BigDecimal!
  timestamp: BigInt!
}
```

#### socio3/subgraph.yaml

```yaml
specVersion: 0.0.5
schema:
  file: ./schema.graphql
dataSources:
  - kind: ethereum
    name: PostContract
    network: polygon-amoy
    source:
      address: "0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4"
      abi: PostContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - Post
        - User
      abis:
        - name: PostContract
          file: ./abis/PostContract.json
      eventHandlers:
        - event: PostCreated(indexed uint256,indexed address,string,uint256)
          handler: handlePostCreated
        - event: PostReported(indexed uint256,indexed address,uint8,string)
          handler: handlePostReported
        - event: PostRemoved(indexed uint256,indexed address,string)
          handler: handlePostRemoved
      file: ./src/post-contract.ts

  - kind: ethereum
    name: SocialContract
    network: polygon-amoy
    source:
      address: "0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E"
      abi: SocialContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - User
        - Follow
        - Tip
      abis:
        - name: SocialContract
          file: ./abis/SocialContract.json
      eventHandlers:
        - event: UserFollowed(indexed address,indexed address)
          handler: handleUserFollowed
        - event: UserUnfollowed(indexed address,indexed address)
          handler: handleUserUnfollowed
        - event: PostLiked(indexed uint256,indexed address)
          handler: handlePostLiked
        - event: PostUnliked(indexed uint256,indexed address)
          handler: handlePostUnliked
        - event: PostTipped(indexed uint256,indexed address,indexed address,uint256)
          handler: handlePostTipped
      file: ./src/social-contract.ts

  - kind: ethereum
    name: ProfileContract
    network: polygon-amoy
    source:
      address: "0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b"
      abi: ProfileContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - User
      abis:
        - name: ProfileContract
          file: ./abis/ProfileContract.json
      eventHandlers:
        - event: ProfileCreated(indexed address,string,string,uint256)
          handler: handleProfileCreated
        - event: ProfileUpdated(indexed address,string,uint256)
          handler: handleProfileUpdated
      file: ./src/profile-contract.ts
```

#### socio3/src/post-contract.ts

```typescript
import { BigInt, BigDecimal } from '@graphprotocol/graph-ts';
import { PostCreated, PostReported, PostRemoved } from '../generated/PostContract/PostContract';
import { Post, User } from '../generated/schema';

function getOrCreateUser(address: string): User {
  let user = User.load(address);
  if (!user) {
    user = new User(address);
    user.followerCount = BigInt.fromI32(0);
    user.followingCount = BigInt.fromI32(0);
    user.tipsReceived = BigDecimal.fromString('0');
  }
  return user;
}

export function handlePostCreated(event: PostCreated): void {
  const author = event.params.author.toHexString().toLowerCase();
  const user = getOrCreateUser(author);
  user.save();

  const post = new Post(event.params.postId.toString());
  post.author = author;
  post.ipfsHash = event.params.ipfsHash;
  post.timestamp = event.params.timestamp;
  post.likesCount = BigInt.fromI32(0);
  post.tipsTotal = BigDecimal.fromString('0');
  post.reportCount = BigInt.fromI32(0);
  post.isRemoved = false;
  post.save();
}

export function handlePostReported(event: PostReported): void {
  const post = Post.load(event.params.postId.toString());
  if (!post) return;
  post.reportCount = post.reportCount.plus(BigInt.fromI32(1));
  post.save();
}

export function handlePostRemoved(event: PostRemoved): void {
  const post = Post.load(event.params.postId.toString());
  if (!post) return;
  post.isRemoved = true;
  post.removalReason = event.params.reason;
  post.save();
}
```

#### socio3/src/social-contract.ts

```typescript
import { BigInt, BigDecimal } from '@graphprotocol/graph-ts';
import {
  UserFollowed, UserUnfollowed,
  PostLiked, PostUnliked, PostTipped
} from '../generated/SocialContract/SocialContract';
import { User, Post, Follow, Tip } from '../generated/schema';

function getOrCreateUser(address: string): User {
  let user = User.load(address);
  if (!user) {
    user = new User(address);
    user.followerCount = BigInt.fromI32(0);
    user.followingCount = BigInt.fromI32(0);
    user.tipsReceived = BigDecimal.fromString('0');
  }
  return user;
}

export function handleUserFollowed(event: UserFollowed): void {
  const followerAddr = event.params.follower.toHexString().toLowerCase();
  const followedAddr = event.params.followed.toHexString().toLowerCase();

  const follower = getOrCreateUser(followerAddr);
  follower.followingCount = follower.followingCount.plus(BigInt.fromI32(1));
  follower.save();

  const followed = getOrCreateUser(followedAddr);
  followed.followerCount = followed.followerCount.plus(BigInt.fromI32(1));
  followed.save();

  const followId = `${followerAddr}-${followedAddr}`;
  const follow = new Follow(followId);
  follow.follower = followerAddr;
  follow.following = followedAddr;
  follow.timestamp = event.block.timestamp;
  follow.save();
}

export function handleUserUnfollowed(event: UserUnfollowed): void {
  const followerAddr = event.params.follower.toHexString().toLowerCase();
  const unfollowedAddr = event.params.unfollowed.toHexString().toLowerCase();

  const follower = getOrCreateUser(followerAddr);
  if (follower.followingCount.gt(BigInt.fromI32(0)))
    follower.followingCount = follower.followingCount.minus(BigInt.fromI32(1));
  follower.save();

  const unfollowed = getOrCreateUser(unfollowedAddr);
  if (unfollowed.followerCount.gt(BigInt.fromI32(0)))
    unfollowed.followerCount = unfollowed.followerCount.minus(BigInt.fromI32(1));
  unfollowed.save();
}

export function handlePostLiked(event: PostLiked): void {
  const post = Post.load(event.params.postId.toString());
  if (!post) return;
  post.likesCount = post.likesCount.plus(BigInt.fromI32(1));
  post.save();
}

export function handlePostUnliked(event: PostUnliked): void {
  const post = Post.load(event.params.postId.toString());
  if (!post) return;
  if (post.likesCount.gt(BigInt.fromI32(0)))
    post.likesCount = post.likesCount.minus(BigInt.fromI32(1));
  post.save();
}

export function handlePostTipped(event: PostTipped): void {
  const amountPOL = event.params.amount.toBigDecimal().div(BigDecimal.fromString('1000000000000000000'));
  const post = Post.load(event.params.postId.toString());
  if (post) {
    post.tipsTotal = post.tipsTotal.plus(amountPOL);
    post.save();
  }
  const recipient = getOrCreateUser(event.params.recipient.toHexString().toLowerCase());
  recipient.tipsReceived = recipient.tipsReceived.plus(amountPOL);
  recipient.save();

  const tip = new Tip(`${event.transaction.hash.toHexString()}-${event.logIndex.toString()}`);
  tip.post = event.params.postId.toString();
  tip.tipper = event.params.tipper.toHexString().toLowerCase();
  tip.recipient = event.params.recipient.toHexString().toLowerCase();
  tip.amount = amountPOL;
  tip.timestamp = event.block.timestamp;
  tip.save();
}
```

#### socio3/src/profile-contract.ts

```typescript
import { BigInt, BigDecimal } from '@graphprotocol/graph-ts';
import { ProfileCreated, ProfileUpdated } from '../generated/ProfileContract/ProfileContract';
import { User } from '../generated/schema';

function getOrCreateUser(address: string): User {
  let user = User.load(address);
  if (!user) {
    user = new User(address);
    user.followerCount = BigInt.fromI32(0);
    user.followingCount = BigInt.fromI32(0);
    user.tipsReceived = BigDecimal.fromString('0');
  }
  return user;
}

export function handleProfileCreated(event: ProfileCreated): void {
  const addr = event.params.user.toHexString().toLowerCase();
  const user = getOrCreateUser(addr);
  user.ipfsHash = event.params.ipfsHash;
  user.username = event.params.username;
  user.profileTimestamp = event.params.timestamp;
  user.save();
}

export function handleProfileUpdated(event: ProfileUpdated): void {
  const addr = event.params.user.toHexString().toLowerCase();
  const user = getOrCreateUser(addr);
  user.ipfsHash = event.params.ipfsHash;
  user.profileTimestamp = event.params.timestamp;
  user.save();
}
```

### Deploy subgraph

```bash
cd socio3   # the subgraph folder created by graph init
graph codegen && graph build
graph deploy --studio socio3
# Enter version: v0.0.1
# → Gets a Development Query URL like:
# https://api.studio.thegraph.com/query/YOUR_ID/socio3/v0.0.1
# Save this URL — it goes in frontend .env as VITE_GRAPH_URL
```

### Frontend: create graphService.js

**frontend/src/services/graphService.js** — CREATE NEW:

```javascript
// frontend/src/services/graphService.js
// All GraphQL queries to The Graph live here.
// NEVER use eth_getLogs, getLogs, or getContractEvents for reads — use these instead.

const GRAPH_URL = import.meta.env.VITE_GRAPH_URL;

const query = async (gql, variables = {}) => {
  const response = await fetch(GRAPH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: gql, variables }),
  });
  const { data, errors } = await response.json();
  if (errors) throw new Error(errors[0].message);
  return data;
};

// Get recent posts, paginated
// Used by: Explore page, Home feed (fallback when not following anyone)
export const getPosts = async ({ first = 20, skip = 0 } = {}) => {
  const data = await query(`
    query GetPosts($first: Int!, $skip: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: { isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        reportCount
        author { id username ipfsHash followerCount }
      }
    }
  `, { first, skip });
  return data.posts;
};

// Get posts from a specific set of authors (following feed)
// Used by: Home feed when user is following someone
export const getFollowingFeed = async (authorAddresses, { first = 20, skip = 0 } = {}) => {
  const lowercased = authorAddresses.map(a => a.toLowerCase());
  const data = await query(`
    query GetFollowingFeed($authors: [String!]!, $first: Int!, $skip: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: { author_in: $authors, isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author { id username ipfsHash followerCount }
      }
    }
  `, { authors: lowercased, first, skip });
  return data.posts;
};

// Get who a user is following (list of addresses)
// Used by: Home feed — get following list to pass to getFollowingFeed
export const getFollowing = async (address) => {
  const data = await query(`
    query GetFollowing($address: String!) {
      follows(where: { follower: $address }) {
        following { id }
      }
    }
  `, { address: address.toLowerCase() });
  return data.follows.map(f => f.following.id);
};

// Get posts by a single author
// Used by: Profile page
export const getUserPosts = async (address, { first = 20, skip = 0 } = {}) => {
  const data = await query(`
    query GetUserPosts($author: String!, $first: Int!, $skip: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: { author: $author, isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author { id username ipfsHash }
      }
    }
  `, { author: address.toLowerCase(), first, skip });
  return data.posts;
};

// Get user stats (follower/following counts, tips received)
// Used by: Profile page header
export const getUserStats = async (address) => {
  const data = await query(`
    query GetUserStats($address: String!) {
      user(id: $address) {
        followerCount
        followingCount
        tipsReceived
        username
        ipfsHash
      }
    }
  `, { address: address.toLowerCase() });
  return data.user;
};

// Get trending posts (most likes)
// Used by: Explore page trending tab, Trending sidebar
export const getTrendingPosts = async ({ first = 9 } = {}) => {
  const data = await query(`
    query GetTrendingPosts($first: Int!) {
      posts(
        first: $first
        orderBy: likesCount
        orderDirection: desc
        where: { isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author { id username ipfsHash }
      }
    }
  `);
  return data.posts;
};

// Get trending creators (most followers)
// Used by: Trending creators sidebar
export const getTrendingCreators = async (excludeAddress = null, { first = 5 } = {}) => {
  const data = await query(`
    query GetTrendingCreators($first: Int!) {
      users(
        first: $first
        orderBy: followerCount
        orderDirection: desc
        where: { followerCount_gt: "0" }
      ) {
        id
        username
        ipfsHash
        followerCount
      }
    }
  `, { first });
  return data.users.filter(u => u.id !== excludeAddress?.toLowerCase());
};

// Get most tipped posts
// Used by: Explore page "Most Tipped" tab
export const getMostTippedPosts = async ({ first = 20, skip = 0 } = {}) => {
  const data = await query(`
    query GetMostTipped($first: Int!, $skip: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: tipsTotal
        orderDirection: desc
        where: { isRemoved: false, tipsTotal_gt: "0" }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author { id username ipfsHash }
      }
    }
  `, { first, skip });
  return data.posts;
};
```

### Frontend .env additions for Phase 2

```bash
# Add to frontend/.env:
VITE_GRAPH_URL=https://api.studio.thegraph.com/query/YOUR_ID/socio3/v0.0.1
```

### Files to update in frontend

```
hooks/usePosts.js      → replace getAllPosts() with getPosts() from graphService
hooks/useFeed.js       → replace chain-based following feed with getFollowingFeed()
services/feedService.js → remove N isFollowing() RPC calls, use getFollowing() from Graph
hooks/useTrending.js   → replace chain reads with getTrendingPosts() / getTrendingCreators()
hooks/useContracts.js  → remove queryFilterChunked (eth_getLogs) — Graph handles reads
```

**Pattern for rewriting each hook:**

```javascript
// BEFORE (broken pattern)
const getAllPostsFromChain = async () => {
  const posts = await postContract.getAllPosts(); // loads entire blockchain
  // ...
};

// AFTER (Graph pattern)
import { getPosts } from '../services/graphService';

const getAllPosts = async ({ page = 0 } = {}) => {
  const posts = await getPosts({ first: 20, skip: page * 20 });
  // posts already have: id, ipfsHash, timestamp, likesCount, tipsTotal, author
  // Still fetch IPFS metadata via backend for caption/image: fetchPostMetadata(post.ipfsHash)
  return posts;
};
```

### Phase 2 Test Checklist

```
Subgraph:
□ graph deploy --studio socio3 succeeds
□ Studio dashboard shows indexed blocks progressing
□ Playground query returns posts: { id, ipfsHash, timestamp, likesCount }

Frontend:
□ Explore page loads in <2 seconds
□ Home feed shows posts from followed users correctly
□ Profile page shows correct post count, follower/following counts
□ Trending creators sidebar populates
□ Infinite scroll works (second page loads)
□ Zero eth_getLogs errors in console

Do NOT change:
□ likePost() still calls SocialContract directly
□ followUser() still calls SocialContract directly
□ createPost() still calls PostContract directly
□ Comments still come from Firebase
□ Chat still works
```

---

## 7. PHASE 3 — PRIVY AUTH LAYER

### What this phase adds

```
Current:  MetaMask only (EIP-1193, wallet-based)
V2:       Google login + email login → Privy → embedded wallet (auto-generated)
          MetaMask kept as fallback option for existing users
          Users never need MetaMask, seed phrases, or RPC setup
```

### Why embedded wallets

```
Google Login → Privy → Embedded Wallet → 0xABC123...
This wallet is:
  - A real blockchain wallet
  - Can hold and send POL
  - Can receive tips
  - Can interact with contracts
  - Works without MetaMask
  - User never sees seed phrase
```

### Install Privy + dependencies

```bash
cd frontend
npm install @privy-io/react-auth @privy-io/wagmi viem wagmi @tanstack/react-query
npm install buffer process
```

### Get Privy App ID

```
1. Go to dashboard.privy.io
2. Create new app: "Socio3"
3. Under Login Methods: enable Google, Email
4. Under Embedded Wallets: enable "Create wallet on login"
5. Under Networks: add Polygon Amoy (chainId: 80002)
6. Copy App ID → VITE_PRIVY_APP_ID in frontend/.env
```

### Get Pimlico API Key (for Phase 4, set up now)

```
1. Go to dashboard.pimlico.io
2. Create new project: "Socio3"
3. Enable Polygon Amoy in supported networks
4. Copy API Key → VITE_PIMLICO_API_KEY in frontend/.env
```

### vite.config.js update

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    global: 'globalThis',
    'process.env': {},
  },
  resolve: {
    alias: {
      '@noble/curves/nist.js': '@noble/curves/nist',
    },
  },
});
```

### frontend/src/main.jsx — polyfills first

```jsx
// CRITICAL: These two lines MUST be first — before ANY other import
import { Buffer } from 'buffer';
import process from 'process';
globalThis.Buffer = Buffer;
globalThis.process = process;

// Normal imports after polyfills
import React from 'react';
import ReactDOM from 'react-dom/client';
import { PrivyProvider } from '@privy-io/react-auth';
import { polygonAmoy } from 'viem/chains';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PrivyProvider
      appId={import.meta.env.VITE_PRIVY_APP_ID}
      config={{
        loginMethods: ['google', 'email', 'wallet'],
        appearance: {
          theme: 'dark',
          accentColor: '#7c3aed',
          logo: '/logo.png',
        },
        embeddedWallets: {
          createOnLogin: 'users-without-wallets',
        },
        defaultChain: polygonAmoy,
        supportedChains: [polygonAmoy],
      }}
    >
      <App />
    </PrivyProvider>
  </React.StrictMode>
);
```

### frontend/src/hooks/usePrivyAuth.js — CREATE NEW

```javascript
// frontend/src/hooks/usePrivyAuth.js
// Single hook that wraps Privy and gives the rest of the app what it needs.
// This is the ONLY place Privy is imported in the app.
// All components use this hook — they never import from @privy-io/react-auth directly.

import { usePrivy, useWallets } from '@privy-io/react-auth';
import { useEffect, useState } from 'react';

export const usePrivyAuth = () => {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const [userAddress, setUserAddress] = useState(null);

  useEffect(() => {
    if (!authenticated || !wallets.length) {
      setUserAddress(null);
      return;
    }
    // Prefer embedded wallet — fallback to first available wallet
    const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
    const activeWallet = embeddedWallet || wallets[0];
    setUserAddress(activeWallet?.address || null);
  }, [authenticated, wallets]);

  return {
    ready,                    // boolean — Privy SDK is loaded
    authenticated,            // boolean — user is logged in
    user,                     // Privy user object
    userAddress,              // string | null — the active wallet address (0x...)
    login,                    // Function — opens Privy modal (Google / email / wallet)
    logout,                   // Function — logs out, clears state
    wallets,                  // Array — all wallets (embedded + external)
  };
};
```

### Update auth context

The existing `WalletContext` or equivalent auth context needs to use `usePrivyAuth` as the auth source while keeping the same interface so all components that read `currentUser` / `account` / `address` continue to work without changes.

```javascript
// frontend/src/context/WalletContext.jsx (or equivalent)
// UPDATE: replace MetaMask provider logic with Privy

import { usePrivyAuth } from '../hooks/usePrivyAuth';

// Inside the context provider:
const { ready, authenticated, userAddress, login, logout } = usePrivyAuth();

// The value provided to the rest of the app stays the same interface:
// { account: userAddress, isConnected: authenticated, connectWallet: login, disconnectWallet: logout }
// Map Privy fields to the existing shape so no other component needs to change.
```

### frontend/.env additions for Phase 3

```bash
VITE_PRIVY_APP_ID=your_privy_app_id_here
VITE_PIMLICO_API_KEY=your_pimlico_api_key_here
```

### Phase 3 Test Checklist

```
□ npm run dev — no Buffer/process errors in console
□ Login modal opens with Google + Email + Wallet options
□ Google login works → user gets embedded wallet → address appears in UI
□ Email login works → user gets embedded wallet
□ MetaMask login still works (wallet option)
□ userAddress is set after login
□ logout() clears address and state
□ Existing features still work after login:
  □ Home feed loads
  □ Profile page loads
  □ Posts load (IPFS via backend)
  □ Chat works
  □ Firebase features work
□ No existing component had to change (context interface preserved)
```

---

## 8. PHASE 4 — ERC-4337 SMART ACCOUNTS + GASLESS TRANSACTIONS

### What this phase adds

```
Current:  User signs every tx with MetaMask — pays gas in POL
V2:       Privy EOA → Smart Account (ERC-4337) → Pimlico Paymaster pays gas
          User still needs POL for tips (paymaster covers gas only, not tip amount)
          All social actions are gasless:
            createPost(), followUser(), unfollowUser()
            likePost(), unlikePost(), updateProfile(), reportPost()
```

### Stack for Phase 4

```
Privy          → provides the signer (embedded wallet EOA)
permissionless → converts EOA to Smart Account (toSimpleSmartAccount)
Pimlico        → bundler + paymaster (gas sponsorship)
viem           → used internally by permissionless
Ethers.js v6   → kept for tip reads and balance checks (not replaced)
```

### Install permissionless

```bash
cd frontend
npm install permissionless
```

### frontend/src/utils/smartAccount.js — CREATE NEW

```javascript
// frontend/src/utils/smartAccount.js
// Initializes ERC-4337 smart account from a Privy embedded wallet signer.
//
// RULES:
// - Pass paymaster: pimlicoClient DIRECTLY — never write custom stub/data functions
// - Use writeContract() for contract calls — NEVER sendTransaction() (erases calldata)
// - Always null-check smartAccountClient before calling it
// - This file is pure setup — no React, no hooks

import { createPublicClient, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { toSimpleSmartAccount } from 'permissionless/accounts';
import { createSmartAccountClient } from 'permissionless';
import { createPimlicoClient } from 'permissionless/clients/pimlico';

const ENTRY_POINT_ADDRESS = '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789';
const PIMLICO_URL = `https://api.pimlico.io/v2/80002/rpc?apikey=${import.meta.env.VITE_PIMLICO_API_KEY}`;
const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://rpc-amoy.polygon.technology';

export const initSmartAccount = async (viemAccount) => {
  const publicClient = createPublicClient({
    chain: polygonAmoy,
    transport: http(RPC_URL),
  });

  // Step 1: Convert Privy EOA to ERC-4337 Simple Smart Account
  const simpleAccount = await toSimpleSmartAccount({
    client: publicClient,
    owner: viemAccount,
    entryPoint: { address: ENTRY_POINT_ADDRESS, version: '0.6' },
  });

  // Step 2: Create Pimlico client (bundler + paymaster in one)
  const pimlicoClient = createPimlicoClient({
    transport: http(PIMLICO_URL),
    entryPoint: { address: ENTRY_POINT_ADDRESS, version: '0.6' },
  });

  // Step 3: Create Smart Account Client
  // CRITICAL: pass pimlicoClient directly as paymaster — do NOT write custom stub functions
  const smartAccountClient = createSmartAccountClient({
    account: simpleAccount,
    chain: polygonAmoy,
    bundlerTransport: http(PIMLICO_URL),
    paymaster: pimlicoClient,            // ← pass client directly
    userOperation: {
      estimateFeesPerGas: async () => (await pimlicoClient.getUserOperationGasPrice()).fast,
    },
  });

  return {
    smartAccountClient,
    smartAccountAddress: simpleAccount.address,
    publicClient,
  };
};
```

### frontend/src/hooks/useSmartAccount.js — CREATE NEW

```javascript
// frontend/src/hooks/useSmartAccount.js
// Wires Privy embedded wallet → Smart Account initialization.
// The rest of the app uses smartAccountClient for all contract writes.

import { useState, useEffect, useRef } from 'react';
import { useWallets } from '@privy-io/react-auth';
import { initSmartAccount } from '../utils/smartAccount';

export const useSmartAccount = () => {
  const { wallets } = useWallets();
  const [smartAccountClient, setSmartAccountClient] = useState(null);
  const [smartAccountAddress, setSmartAccountAddress] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const initRef = useRef(false); // prevent double-init in React StrictMode

  useEffect(() => {
    const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
    if (!embeddedWallet) {
      setSmartAccountClient(null);
      setSmartAccountAddress(null);
      setIsReady(false);
      return;
    }
    if (initRef.current) return;
    initRef.current = true;

    setIsLoading(true);
    setError(null);

    embeddedWallet.getEthereumProvider()
      .then(async (provider) => {
        // Convert Privy provider to viem account
        const { createWalletClient, custom } = await import('viem');
        const { polygonAmoy } = await import('viem/chains');
        const walletClient = createWalletClient({ chain: polygonAmoy, transport: custom(provider) });
        const [address] = await walletClient.getAddresses();
        const viemAccount = { address, signMessage: (msg) => walletClient.signMessage({ account: address, ...msg }), signTypedData: (data) => walletClient.signTypedData({ account: address, ...data }) };

        const { smartAccountClient: client, smartAccountAddress: addr } = await initSmartAccount(viemAccount);
        setSmartAccountClient(client);
        setSmartAccountAddress(addr);
        setIsReady(true);
      })
      .catch((err) => {
        console.error('[SmartAccount] Init failed:', err);
        setError(err.message || 'Smart account initialization failed');
      })
      .finally(() => {
        setIsLoading(false);
        initRef.current = false;
      });
  }, [wallets]);

  return { smartAccountClient, smartAccountAddress, isReady, isLoading, error };
};
```

### How to send gasless transactions (the only correct pattern)

```javascript
// CORRECT — use writeContract, never sendTransaction
const hash = await smartAccountClient.writeContract({
  address: POST_CONTRACT_ADDRESS,
  abi: PostContractABI,
  functionName: 'createPost',
  args: [ipfsHash],
});
// Wait for confirmation
const { waitForTransactionReceipt } = await import('viem/actions');
const receipt = await waitForTransactionReceipt(smartAccountClient, { hash });
if (receipt.status !== 'success') throw new Error('Transaction reverted');

// WRONG — sendTransaction silently erases ABI args
// const hash = await smartAccountClient.sendTransaction({ abi, functionName, args }); // ❌
```

### How to read contract state

```javascript
// CORRECT — readContract with account override for msg.sender
const result = await publicClient.readContract({
  address: CONTRACT_ADDRESS,
  abi: ContractABI,
  functionName: 'getUserData',
  account: smartAccountAddress, // ← overrides msg.sender in view functions
});

// WRONG — getLogs / getContractEvents
// const events = await publicClient.getLogs({ ... }); // ❌ rate-limited on Amoy
```

### Update contract write calls in existing hooks

For each contract write (createPost, likePost, followUser, etc.):

```javascript
// Pattern: replace ethers.js contract call with smartAccountClient.writeContract
// BEFORE (ethers.js, requires MetaMask, user pays gas):
const tx = await postContract.createPost(ipfsHash);
await tx.wait();

// AFTER (ERC-4337, gasless via Pimlico):
if (!smartAccountClient) throw new Error('Wallet not ready — please sign in');
const hash = await smartAccountClient.writeContract({
  address: POST_CONTRACT_ADDRESS,
  abi: PostContractABI,
  functionName: 'createPost',
  args: [ipfsHash],
});
// Optionally await receipt for confirmation-sensitive ops:
// const receipt = await waitForTransactionReceipt(smartAccountClient, { hash });
```

**Contract functions to make gasless (all of these):**

```
PostContract:    createPost(ipfsHash)
                 reportPost(postId, reportType, reason)
SocialContract:  followUser(address)
                 unfollowUser(address)
                 likePost(postId)
                 unlikePost(postId)
ProfileContract: createProfile(ipfsHash, username)
                 updateProfile(ipfsHash)
```

**Tips stay as real POL transfers** — paymaster only covers gas:

```javascript
// tipPost stays as-is with value — paymaster covers gas, not the tip amount
const hash = await smartAccountClient.writeContract({
  address: SOCIAL_CONTRACT_ADDRESS,
  abi: SocialContractABI,
  functionName: 'tipPost',
  args: [postId],
  value: parseEther(tipAmount), // user's real POL, not covered by paymaster
});
```

### Session expiry guard (add to every transaction handler)

```javascript
// Always guard before transacting
const handleCreatePost = async (ipfsHash) => {
  if (!smartAccountClient) {
    // Show re-login UI, don't silently fail
    throw new Error('Wallet session expired — please sign in again');
  }
  // ... proceed with writeContract
};
```

### Phase 4 Test Checklist

```
□ Smart account initializes after Google login (no MetaMask)
□ smartAccountAddress is different from the Privy EOA address (it's the smart account)
□ smartAccountAddress is deterministic — same user → same address on refresh
□ createPost() works without MetaMask popup, no gas fee shown to user
□ likePost() works gaslessly
□ followUser() works gaslessly
□ tipPost() correctly sends POL (paymaster covers gas only)
□ Pimlico dashboard shows sponsored UserOperations
□ Amoy explorer confirms on-chain txs at smart account address
□ Session expiry handled — re-login prompt shown, no silent failure
□ No AA21 / AA31 errors (check Pimlico API key + Amoy enabled in dashboard)
□ No nonce errors (if seen, wait 60s and retry — pending UserOp in mempool)
```

---

## 9. PHASE 5 — REMOVE METAMASK DEPENDENCY

### What this phase does

```
Before: MetaMask required for all users
After:  Embedded wallet is primary — MetaMask is optional external wallet
        Existing MetaMask users: still work via Privy's "wallet" login method
        New users: Google / email → embedded wallet → no MetaMask needed
```

### Changes

```
1. Remove MetaMask install prompts from UI
2. Replace "Connect Wallet" button with Privy login modal trigger
3. Remove window.ethereum checks that block the app
4. Remove network switch prompts (embedded wallet is always on Polygon Amoy)
5. Remove "wrong network" error states (Privy manages chain automatically)
6. Update onboarding copy: "Sign in with Google" instead of "Install MetaMask"
7. Welcome gift: faucet now sends POL to smartAccountAddress (not EOA)
```

### What does NOT change

```
✅ MetaMask login still available as a Privy login method option
✅ Users who log in with MetaMask get the same smart account UX
✅ All contract addresses stay the same
✅ All Firebase features stay the same
✅ All IPFS/Pinata features stay the same
✅ The Graph queries stay the same
```

### Phase 5 Test Checklist

```
□ New user can sign up with Google — no MetaMask install page shown
□ New user gets embedded wallet automatically
□ Faucet sends POL to smartAccountAddress (verify on Amoy explorer)
□ All social features work without MetaMask installed
□ Existing user who logs in with MetaMask still sees their profile and posts
□ No window.ethereum undefined errors in console
□ Mobile browser works (MetaMask not available on mobile — embedded wallet fills gap)
```

---

## 10. PHASE 6 — FINAL CLEANUP + DEPLOY

### Environment variables — complete list

**frontend/.env (production)**

```bash
# Blockchain
VITE_RPC_URL=https://rpc-amoy.polygon.technology

# Auth + Smart Accounts
VITE_PRIVY_APP_ID=your_privy_app_id
VITE_PIMLICO_API_KEY=your_pimlico_api_key

# The Graph
VITE_GRAPH_URL=https://api.studio.thegraph.com/query/YOUR_ID/socio3/v0.0.1

# Backend
VITE_SERVER_URL=https://your-app.up.railway.app

# IPFS (Pinata) — keep for direct fallback
VITE_PINATA_GATEWAY_URL=https://your-gateway.mypinata.cloud
VITE_PINATA_GATEWAY_TOKEN=your_gateway_token
VITE_PINATA_JWT=your_pinata_jwt

# Firebase — unchanged
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# NSFW detection — unchanged
VITE_JIGSAWSTACK_API_KEY=...

# REMOVED — do not put these in frontend/.env:
# VITE_FAUCET_MASTER_PASSWORD  ← moved to backend
# VITE_FAUCET_API_URL          ← moved to backend
```

**backend/.env (production on Railway)**

```bash
PORT=3001
UPSTASH_REDIS_REST_URL=https://YOUR_DB.upstash.io
UPSTASH_REDIS_REST_TOKEN=YOUR_TOKEN
PINATA_GATEWAY_URL=https://your-gateway.mypinata.cloud
PINATA_GATEWAY_TOKEN=your_gateway_token
FAUCET_API_URL=https://sepolia-faucet-service.vercel.app/api/faucet
FAUCET_MASTER_PASSWORD=your_faucet_password
FRONTEND_ORIGIN=https://your-socio3-app.vercel.app
```

### Railway deploy

```
1. railway.app → New Project → Deploy from GitHub repo
2. Select socio3 repo
3. Settings → Root Directory → set to: backend
4. Settings → Start Command → set to: npm start
5. Settings → Environment Variables → add all backend .env values
6. Deploy
7. Copy Railway URL (e.g. https://socio3-backend-production.up.railway.app)
8. Update VITE_SERVER_URL in frontend/.env and Vercel dashboard
9. Add UptimeRobot ping to /health endpoint (prevents Railway sleep on free tier)
```

### Vercel deploy (frontend)

```
1. Vercel dashboard → your project → Settings → Environment Variables
2. Add all frontend .env variables
3. Trigger redeploy
```

### Final verification checklist

```
Security:
□ grep -r "<faucet-master-password>" frontend/    → returns nothing
□ grep -r "FAUCET_MASTER_PASSWORD" frontend/  → returns nothing
□ No wallet private keys in any VITE_ variable
□ backend/.env not committed to git

Performance:
□ Home feed loads < 2 seconds (The Graph)
□ Explore page loads < 2 seconds (The Graph)
□ Repeat IPFS loads < 100ms (Redis cache hit)
□ No eth_getLogs errors in console
□ No RPC rate-limit errors in console

Auth:
□ Google login works on production
□ Email login works on production
□ Embedded wallet created on first login
□ smartAccountAddress is deterministic across sessions

Gasless:
□ createPost() — no gas fee shown to user, tx confirmed on Amoy
□ likePost() — gasless
□ followUser() — gasless
□ Pimlico dashboard shows sponsored ops
□ tipPost() — correctly transfers real POL

Backend (Railway):
□ GET /health → { status: "ok", redis: "connected" }
□ IPFS cache working (X-Cache: HIT on second request)
□ Faucet rate limit working (429 on second request from same address)
□ UptimeRobot ping configured

The Graph:
□ Subgraph indexed to current block
□ getPosts() returns correct data
□ getFollowingFeed() returns correct following feed
□ getUserStats() returns correct follower/following counts

Existing features still working:
□ Real-time chat (Firebase)
□ Comments (Firebase)
□ Online presence (Firebase)
□ Notifications (Firebase)
□ Post images loading (IPFS via backend)
□ Profile pictures loading
□ Admin dashboard
□ NSFW detection on post creation
□ Saved posts
□ Search
```

---

## 11. FILE CHANGE SUMMARY

### CREATE (new files)

```
backend/                           ← entire new folder
  package.json
  server.js
  .env                             ← never commit
  .env.example
  .gitignore
  routes/ipfs.js
  routes/faucet.js
  services/redis.js

socio3/                            ← subgraph folder (graph init creates it)
  schema.graphql
  subgraph.yaml
  src/post-contract.ts
  src/social-contract.ts
  src/profile-contract.ts

frontend/src/
  services/graphService.js
  hooks/usePrivyAuth.js
  hooks/useSmartAccount.js
  utils/smartAccount.js
```

### UPDATE (existing files)

```
frontend/src/main.jsx              ← add polyfills, wrap with PrivyProvider
frontend/vite.config.js            ← add global/process define, alias
frontend/src/config/pinata.js      ← fetchPostMetadata hits backend
frontend/src/services/faucetService.js ← remove password, call backend
frontend/src/context/WalletContext.jsx ← use usePrivyAuth as auth source
frontend/src/hooks/usePosts.js     ← use graphService.getPosts
frontend/src/hooks/useFeed.js      ← use graphService.getFollowingFeed
frontend/src/services/feedService.js ← remove N isFollowing() RPC calls
frontend/src/hooks/useTrending.js  ← use graphService.getTrendingPosts
frontend/src/hooks/useContracts.js ← remove queryFilterChunked
frontend/.env                      ← remove VITE_FAUCET_MASTER_PASSWORD, add new vars
frontend/package.json              ← new deps (privy, permissionless, viem, wagmi, buffer)
```

### DO NOT TOUCH

```
contracts/                         ← deployed contracts stay the same
frontend/src/services/firebaseService.js
frontend/src/services/chatService.js
frontend/src/hooks/usePresence.js
frontend/src/services/tipService.js
vercel.json
All Solidity .sol files
```

---

## 12. CRITICAL ANTI-PATTERNS — NEVER DO THESE

```javascript
// ❌ Never use sendTransaction for contract calls
await smartAccountClient.sendTransaction({ abi, functionName, args }); // erases calldata

// ✅ Always use writeContract
await smartAccountClient.writeContract({ address, abi, functionName, args });

// ❌ Never query events from the chain
await publicClient.getLogs({ event, fromBlock: 'earliest' }); // rate-limited on Amoy

// ✅ Use The Graph for all reads
const posts = await getPosts({ first: 20, skip: 0 });

// ❌ Never write custom paymaster stub functions
paymaster: { getPaymasterStubData: ..., getPaymasterData: ... } // breaks simulation

// ✅ Pass pimlicoClient directly
paymaster: pimlicoClient

// ❌ Never put polyfills after other imports in main.jsx
import React from 'react';    // ← React loads first = viem breaks
import { Buffer } from 'buffer'; // too late

// ✅ Polyfills are the first two lines
import { Buffer } from 'buffer';
import process from 'process';
globalThis.Buffer = Buffer;
globalThis.process = process;
// NOW import React, etc.

// ❌ Never expose secrets in VITE_ variables
VITE_FAUCET_MASTER_PASSWORD=... // shows up in browser bundle

// ✅ Secrets live in backend .env only
FAUCET_MASTER_PASSWORD=... // backend .env, never committed

// ❌ Never call smartAccountClient without null check
await smartAccountClient.writeContract(...); // crashes if session expired

// ✅ Always guard
if (!smartAccountClient) throw new Error('Session expired — sign in again');
await smartAccountClient.writeContract(...);
```

---

*Prepared by: Atharva Baodhankar*
*Date: May 2026*
*Stack: React 19 + Vite + Tailwind v4 + Privy + Permissionless + Pimlico + The Graph + Redis + Railway*