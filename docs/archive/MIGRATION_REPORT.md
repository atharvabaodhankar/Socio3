> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# Socio3: High-Performance Migration & Gas Optimization Report

## 📅 Date: April 1, 2026
## 🛠 Status: Completed

This report documents the architectural overhaul of the Socio3 frontend and the deployment of a custom subgraph to eliminate RPC rate-limiting and transaction failure issues on the Polygon Amoy network.

---

## 1. The Graph Integration (GraphQL Migration)

### 🔴 The Problem 
Socio3 was previously relying on `ethers.js` to filter blockchain events (`eth_getLogs`) directly via a public RPC provider. 
- **Symptoms**: "Rate limit exceeded" errors, slow feed loading (5-10 seconds), and high bandwidth usage.
- **Root Cause**: The frontend had to fetch thousands of blocks' worth of logs and filter them client-side in a loop.

### 🟢 The Solution
We deployed a custom **Socio3 Subgraph** to The Graph Protocol.
- **Deployment**: Polygon Amoy (`v0.0.1`)
- **Query URL**: `https://api.studio.thegraph.com/query/1745627/socio-3/0.0.1`

### 🚀 Key Improvements
- **Instant Loading**: Feed and profile stats now load in <200ms.
- **Off-chain Indexing**: The Graph handles the complex job of mapping contract events (`PostCreated`, `UserFollowed`, etc.) into a queryable database.
- **Relational Queries**: We can now fetch a user's stats (followers, following, total tips) in a single GraphQL request instead of 4 separate contract calls.

---

## 2. Polygon Amoy Gas Optimization

### 🔴 The Problem
Users were experiencing `transaction gas price below minimum` and `CALL_EXCEPTION` errors when trying to create posts or update profiles.
- **Root Cause**: Polygon Amoy requires a minimum **25 Gwei Priority Fee (Tip)**. Standard wallet estimates often fell below this threshold. Additionally, volatile gas prices caused `estimateGas` to fail during simulation.

### 🟢 The Solution
We implemented a **Global Gas Strategy** in `useContracts.js` and `profileService.js`.
- **Priority Floor**: Hard-coded a minimum floor of **30 Gwei** for all transactions.
- **EIP-1559 Compliance**: Optimized the `maxFeePerGas` formula: `(BaseFee * 2) + PriorityFee`.
- **Gas Limit Buffer**: Added a **20% manual buffer** to all `gasLimit` estimates to prevent simulation reverts.

---

## 3. Frontend Architecture Updates

### 🏗 Service Layer
- **`graphService.js`**: New core service managing all GraphQL communication via Apollo-style fetch queries.
- **`profileService.js`**: Refactored to prioritize The Graph for metadata, falling back to IPFS only for rich content.

### 🪝 React Hooks
- **`usePosts.js`**: Now fetches the global feed from the subgraph.
- **`useFollow.js`**: Updated to use indexed follower counts.
- **`useTrending.js`**: Now performs server-side sorting (e.g., `orderBy: followerCount`) via GraphQL instead of sorting small arrays in the browser.

---

## 4. Node.js Backend & Redis Caching (Infrastructure Overhaul)

### 🔴 The Problem 
1. **IPFS Latency**: Every page load required 20+ direct calls to the Pinata gateway, causing 3-8 second load times.
2. **Security Vulnerability**: The Faucet master password was exposed in the frontend `.env`, allowing potential drainage.
3. **Connection Overhead**: Client-side REST calls to Redis (Upstash) were inefficient for high-frequency caching.

### 🟢 The Solution
We introduced a dedicated **Node.js + Express** backend server (deployed on Railway).
- **IPFS Cache Proxy**: `GET /api/ipfs/:hash` checks **Upstash Redis** first.
- **Secure Faucet Proxy**: `POST /api/faucet` handles the master password server-side.
- **Rate Limiting**: Implemented 24-hour rate limiting in Redis to prevent faucet exploitation.

### 🚀 Key Improvements
- **Repeat Loads**: Page ready in **~65ms** (vs. 3000ms+) thanks to Redis HITs.
- **Improved Security**: Secrets removed from the client-side bundle.
- **Custom Domains**: Backend configured to support `socio3.app` and `socio3.vercel.app` via CORS.

---

## 5. Technical Summary (Amoy Production)

| Component | Status | Details |
| :--- | :--- | :--- |
| **Network** | Live | Polygon Amoy (80002) |
| **Backend** | Live | Express.js (Railway) |
| **Caching** | Live | Upstash Redis (7 day TTL) |
| **Indexing** | Live | The Graph Studio |
| **Contracts** | Validated | Post, Social, Profile Contracts |
| **Gas Policy** | Active | 30 Gwei Floor + 1.2x Limit Buffer |

---
*Document created by Socio3 Core Development Team.*

