# Socio3 — Decentralized Social Media Platform

> [!IMPORTANT]
> **🚀 V2 ARCHITECTURE UPDATE**: Socio3 has fully migrated to a **Privy + ERC-4337 Account Abstraction** architecture on **Polygon Amoy**. Social interactions (posts, likes, follows) are now **100% gasless** for all users via the Pimlico paymaster. MetaMask wallets are still supported alongside Google/email login. See [Socio3V2.md](./Socio3V2.md) and [SOCIO3_PRIVY_AA_TIPPING_GUIDE.md](./SOCIO3_PRIVY_AA_TIPPING_GUIDE.md) for deep technical details.

A production-grade Web3 social media platform that merges traditional social networking with blockchain technology. Built as a fully decentralized application (dApp), Socio3 provides users with true content ownership, transparent moderation, and direct creator monetization through Ethereum-compatible smart contracts — all with an Instagram-like user experience.

---

## 📌 Project Overview

### Problem Statement

Traditional social media platforms suffer from:
- **Centralized Control**: Platforms own user-generated content and can arbitrarily censor it
- **Opaque Moderation**: Content removal decisions lack transparency and accountability
- **Platform Lock-in**: Users cannot migrate their content or social graphs
- **Indirect Creator Revenue**: Creators rely on platform-controlled monetization with high fees
- **High Crypto Barrier**: Existing Web3 socials require gas fees for every action

### Solution

Socio3 V2 addresses these issues through:

**Gasless Social Interactions**: All posts, likes, follows, and comments are gas-sponsored via the Pimlico ERC-4337 paymaster — users never pay gas for social actions.

**Universal Login**: Users connect via Google, email, or any MetaMask/external wallet. Privy handles all auth complexity transparently.

**Decentralized Content Storage**: Posts stored on IPFS with metadata secured on Polygon Amoy smart contracts.

**Direct Creator Monetization**: POL-based tipping where 100% goes directly to creators with zero platform fees.

**Transparent Blockchain Moderation**: Community-driven, on-chain moderation with publicly auditable actions.

### What Makes This Project Unique

- **ERC-4337 Account Abstraction**: Every social login user gets a Smart Account — gasless UX without compromising decentralization
- **Dual Identity System**: Privy EOA (signer/key) + Smart Account (on-chain identity) — all abstracted cleanly for developers
- **Hybrid Architecture**: Blockchain immutability for posts/follows/tips + Firebase for real-time comments/notifications
- **The Graph Protocol**: GraphQL indexing replaces slow on-chain RPC calls for instant feed loading
- **Self-Healing Search**: Firebase user mappings are proactively synced on every profile visit

---

## 🏗️ System Architecture (V2)

### Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                 │
│  ┌────────────────┐  ┌─────────────────┐  ┌──────────────────┐      │
│  │  React SPA     │  │  Privy SDK      │  │  Viem / Ethers   │      │
│  │  (Vite +       │─▶│  (Google/Email/ │◀─│  Web3 Clients    │      │
│  │   React 19)    │  │   MetaMask)     │  │                  │      │
│  └────────────────┘  └─────────────────┘  └──────────────────┘      │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    ▼                             ▼
┌───────────────────────────┐   ┌─────────────────────────────────────┐
│   ERC-4337 SMART ACCOUNT  │   │          SERVICE LAYER               │
│   (Permissionless + Pimlico│   │  ┌──────────┐ ┌──────────┐         │
│   Bundler + Paymaster)    │   │  │ Node.js  │ │The Graph │         │
│                           │   │  │ Backend  │ │(GraphQL) │         │
│  EOA (Privy) ──signs──▶   │   │  │(Express) │ │          │         │
│  Smart Account ──executes▶│   │  └──────────┘ └──────────┘         │
│  Paymaster ──sponsors gas▶│   │  ┌──────────┐                       │
└──────────────┬────────────┘   │  │Firebase  │                       │
               │                │  │Firestore │                       │
               ▼                │  └──────────┘                       │
┌──────────────────────────────┐└─────────────────────────────────────┘
│  DATA & STATE LAYER          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐            │
│  │ Polygon  │  │  IPFS    │  │ Upstash  │  │Firebase  │            │
│  │  Amoy    │  │ (Pinata) │  │  Redis   │  │Firestore │            │
│  │(Contracts│  │(Storage) │  │ (Cache)  │  │(Realtime)│            │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘            │
└──────────────────────────────────────────────────────────────────────┘
```

### V2 Identity Model

Every user in Socio3 V2 has **two addresses**:

| Layer | Name | Used For |
|-------|------|---------|
| **EOA** | Privy Owner Wallet | Cryptographic signer — never needs gas; signs UserOperations |
| **Smart Account** | ERC-4337 Contract Wallet | On-chain identity — all posts, follows, tips are under this address |

For **MetaMask users**: The EOA IS the Smart Account (no AA layer). `account` from `useWeb3()` returns their MetaMask address directly.

### Layer Descriptions

#### 1. Client Layer

- **React 19** Single Page Application (Vite build)
- **Privy SDK** for universal auth (Google, Email, MetaMask, WalletConnect)
- **Ethers.js v6** for read operations and MetaMask signing
- **Viem** for ERC-4337 UserOperation building and smart account interactions
- **Vanilla CSS** with custom design system

#### 2. Account Abstraction Layer (ERC-4337)

- **Permissionless.js** — creates `SimpleSmartAccount` from Privy EOA
- **Pimlico Bundler** — batches UserOperations and submits to mempool
- **Pimlico Paymaster** — sponsors gas for all social interactions (posts, likes, follows, profile updates)
- **EntryPoint**: `0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789` (ERC-4337 v0.6)

#### 3. Service Layer

**Node.js Backend (Express)**:
- IPFS metadata caching via Upstash Redis (7-day TTL)
- Faucet API proxy — holds master password server-side, not in JS bundle
- Rate limiting and anti-abuse for faucet requests

**The Graph (GraphQL)**:
- Indexes all on-chain events: PostCreated, UserFollowed, PostLiked, PostTipped, ProfileUpdated
- Replaces all direct RPC calls for feed/profile/explore data
- Near-instant queries vs. slow blockchain reads

**Firebase Firestore**:
- Real-time comments (on-snapshot listeners)
- Push notifications (tips, follows, likes, mentions)
- User online/offline presence
- User search index (`searchTerms` array for prefix search)
- Welcome gift / faucet tracking (anti-fraud per wallet address)

#### 4. Business Logic Layer (Smart Contracts — Polygon Amoy)

| Contract | Address | Purpose |
|----------|---------|---------|
| **PostContract** | `0x5d5C1d313f580027204e04E8D4E3162f37A661CF` | Post creation, reporting, auto-moderation |
| **SocialContract** | `0xedb788eb4c9D5B0919C9e9c81947B8417FF57788` | Follow/unfollow, likes, POL tips |
| **ProfileContract** | `0x314FBc86715eD6a8f07C775e775CD4E61CF903Df` | Profile creation, username registry |

**Why three contracts?**: Separation of concerns for independent upgrades, clearer audits, and lower per-interaction gas.

---

## 🔁 Application Flows (V2)

### 1. Authentication Flow

**New User (Google / Email — Social Login)**:
```
1. User clicks "Connect" → Privy modal opens
2. User selects Google / Email
3. Privy creates an Embedded Wallet (EOA) server-side in HSM
4. useSmartAccount.js initializes ERC-4337 Smart Account from EOA
5. account = smartAccountAddress (the on-chain identity)
6. Check ProfileContract.hasProfile(smartAccountAddress) → false
7. EditProfileModal opens for profile creation
8. Profile saved gaslessly via Pimlico paymaster
9. Welcome POL gift sent to EOA (not Smart Account — avoids faucet revert on deployed contracts)
10. User directed to bridge gift from Wallet page
```

**Existing User (MetaMask)**:
```
1. User clicks "Connect" → Privy modal → "Connect Wallet"
2. MetaMask popup requests connection
3. account = MetaMask EOA address (no Smart Account layer)
4. signer = MetaMask ethers.js signer
5. Profile loaded from The Graph by EOA address
6. Home feed displayed
```

**Key Context Values** (`useWeb3()`):

```javascript
{
  account,              // Smart Account address (Privy) OR MetaMask EOA
  privyUserAddress,     // Privy EOA / raw wallet address
  signer,               // EOA signer (MetaMask or Privy embedded wallet)
  smartAccountClient,   // Permissionless smart account client (null for MetaMask)
  smartAccountAddress,  // Smart Account address (null for MetaMask)
  isSmartAccountUser,   // true = Privy social login; false = MetaMask
  isSmartAccountReady,  // true when smart account is fully initialized
  isConnected,          // boolean — any wallet connected
}
```

### 2. Profile Creation Flow

```
1. User fills profile form (username, display name, bio, images)
2. Frontend validates username uniqueness on ProfileContract
3. Images uploaded to IPFS via Pinata
4. Metadata JSON uploaded to IPFS
5. ProfileContract.createProfile(ipfsHash, username) called:
   - Privy users: via smartAccountClient.writeContract() — GASLESS
   - MetaMask users: via ethers.js signer — user pays gas
6. The Graph indexes ProfileUpdated event
7. createUserMapping() called → Firebase 'users' doc created with searchTerms
8. Welcome POL gift triggered to EOA (faucet → EOA, not Smart Account)
```

> [!IMPORTANT]
> **Critical**: The faucet must always send to the **EOA** (`privyUserAddress`), never the Smart Account. Deployed Smart Account contracts require more gas than the standard faucet's fixed 25k gas limit — transfers to the Smart Account will REVERT silently. Users bridge their EOA funds to the Smart Account via the Wallet page.

### 3. Post Creation Flow

```
1. User navigates to /upload
2. Selects image (validated: < 10MB, compressed client-side)
3. Writes caption (max 2000 chars)
4. Image uploaded to IPFS (Pinata)
5. Metadata JSON uploaded to IPFS
6. PostContract.createPost(metadataHash) called:
   - Privy: gasless via Pimlico paymaster
   - MetaMask: user signs and pays gas
7. PostCreated event emitted, indexed by The Graph
8. Home feed updates on next poll
```

### 4. Tip Flow (V2 — POL)

```
                 ┌─────────────────────────────────────┐
                 │        TIP SENDER                   │
                 │                                     │
  Privy User ───▶│ Smart Account Balance?              │
                 │  YES ──▶ smartAccountClient.         │
                 │          sendTransaction({to, value})│──▶ Recipient Address
                 │  NO  ──▶ Show Bridge Banner          │
                 │          (Wallet page CTA)           │
                 │                                     │
  MetaMask  ───▶│ signer.sendTransaction({to, value}) │──▶ Recipient Address
                 └─────────────────────────────────────┘
```

**Two tip entry points**:
1. **Post tip** (PostCard.jsx): Uses `tipPost()` on SocialContract via `useContracts.tipPost()` — gas sponsored
2. **Profile tip** (TipModal.jsx): Direct ETH transfer via `smartAccountClient.sendTransaction()` or EOA signer

**Balance shown in TipModal** = Smart Account balance (the actual spendable tipping wallet).

If Smart Account is empty but EOA has funds → amber bridge banner shown → user goes to Wallet page → one-click bridge.

### 5. Search Flow

```
1. User types in search bar (300ms debounce)
2. Query 1: Firestore searchUsers(query) — searches pre-computed searchTerms arrays
3. Query 2: The Graph searchUsersInGraph(query) — on-chain fallback
4. Query 3: Direct address match (if 0x... format)
5. Results merged (deduped by address)
6. Self-healing: Any user found in Graph but missing from Firestore
   gets createUserMapping() called in background
7. Results displayed with profile pictures, follow button
```

### 6. Social Interactions (Gasless for Privy Users)

All of the following are **100% gasless** for Privy social login users:

| Action | Contract Call | Paymaster? |
|--------|--------------|-----------|
| Like post | `SocialContract.likePost(postId)` | ✅ Sponsored |
| Unlike post | `SocialContract.unlikePost(postId)` | ✅ Sponsored |
| Follow user | `SocialContract.followUser(address)` | ✅ Sponsored |
| Unfollow user | `SocialContract.unfollowUser(address)` | ✅ Sponsored |
| Create post | `PostContract.createPost(hash)` | ✅ Sponsored |
| Update profile | `ProfileContract.updateProfile(hash)` | ✅ Sponsored |
| Report post | `PostContract.reportPost(id, type)` | ✅ Sponsored |
| Send tip | — | ❌ User pays tip value (but gas is sponsored) |

---

## 🧱 V2 Developer Guide

### Key Files

| File | Purpose |
|------|---------|
| `frontend/src/context/Web3Context.jsx` | Global auth state — single source of truth for `account`, `signer`, `smartAccountClient` |
| `frontend/src/hooks/usePrivyAuth.js` | Wraps Privy SDK — only place Privy is imported |
| `frontend/src/hooks/useSmartAccount.js` | Initializes ERC-4337 smart account from Privy embedded wallet |
| `frontend/src/utils/smartAccount.js` | Pure setup: Permissionless + Pimlico client initialization |
| `frontend/src/hooks/useContracts.js` | Contract interaction hooks — automatically uses smart account when available |
| `frontend/src/services/profileService.js` | Profile CRUD — reads from The Graph, writes to blockchain |
| `frontend/src/services/userMappingService.js` | Firebase user search index — `createUserMapping()`, `searchUsers()` |
| `frontend/src/services/faucetService.js` | POL faucet — always sends to EOA, never Smart Account |
| `frontend/src/components/TipModal.jsx` | Profile-level tip UI — handles both Privy and MetaMask paths |

### Developer Rules (MUST READ)

#### Rule 1: Always use `account` from `useWeb3()`

```javascript
const { account } = useWeb3();
// account = Smart Account for Privy users
// account = MetaMask EOA for external wallets
// NEVER read window.ethereum.selectedAddress or user.wallet.address directly
```

#### Rule 2: Faucet goes to EOA, not Smart Account

```javascript
// ✅ Correct
const faucetRecipient = privyUserAddress || account;
await requestTestPOLAdmin(faucetRecipient);

// ❌ Wrong — will REVERT on deployed Smart Account contract
await requestTestPOLAdmin(account); // account = Smart Account = contract address
```

**Why?** Standard faucets send native transfers with ~25,000 gas. Deployed `SimpleSmartAccount` contracts delegate their `receive()` call to an implementation contract, consuming >25k gas → transaction reverts silently.

#### Rule 3: Contract writes use smartAccountClient

```javascript
const { smartAccountClient, signer } = useWeb3();

if (smartAccountClient) {
  // Privy path — gasless via Pimlico
  await smartAccountClient.writeContract({ address, abi, functionName, args });
} else {
  // MetaMask path — user pays gas
  await contract.someFunction(args);
}
```

#### Rule 4: NEVER use sendTransaction() for contract calls with calldata

```javascript
// ✅ Correct for contract calls
await smartAccountClient.writeContract({ ... });

// ❌ Wrong — Permissionless erases calldata in sendTransaction()
await smartAccountClient.sendTransaction({ to: contractAddress, data: calldata });

// ✅ OK for plain ETH transfers (no calldata)
await smartAccountClient.sendTransaction({ to: recipientEOA, value: parseEther('0.01') });
```

#### Rule 5: Check isSmartAccountReady before enabling actions

```javascript
const { isSmartAccountReady } = useWeb3();
<button disabled={!isSmartAccountReady}>Post</button>
```

#### Rule 6: Balance checks use the active account

```javascript
// ✅ Correct — checks Smart Account balance (the tipping wallet)
const balance = await provider.getBalance(account);

// For Privy users who also want to show EOA balance:
if (isSmartAccountUser && privyUserAddress) {
  const eoaBalance = await provider.getBalance(privyUserAddress);
}
```

---

## 📂 Folder Structure (V2)

```
socio3/
│
├── contracts/                          # Solidity smart contracts (Polygon Amoy)
│   ├── PostContract.sol               # Post creation, reports, auto-moderation
│   ├── SocialContract.sol             # Follows, likes, POL tips
│   └── ProfileContract.sol            # User profiles and username registry
│
├── frontend/                           # React application (Vite)
│   ├── src/
│   │   ├── pages/                     # Route-level components
│   │   │   ├── Home.jsx              # Feed from followed users (The Graph)
│   │   │   ├── Explore.jsx           # Trending creators and top posts
│   │   │   ├── Search.jsx            # Multi-source user search
│   │   │   ├── Profile.jsx           # User profile with posts/stats/tips
│   │   │   ├── Upload.jsx            # Create new post (gasless for Privy)
│   │   │   ├── Post.jsx              # Individual post detail
│   │   │   ├── Wallet.jsx            # Balance, faucet, EOA→AA bridge card
│   │   │   ├── Admin.jsx             # Moderation dashboard (contract owner)
│   │   │   └── Messages.jsx          # Firebase real-time chat
│   │   │
│   │   ├── components/                # Reusable UI components
│   │   │   ├── Navbar.jsx            # Navigation + wallet status
│   │   │   ├── PostCard.jsx          # Post with like/tip/report (gasless)
│   │   │   ├── TipModal.jsx          # Tip UI — Privy AA + MetaMask paths
│   │   │   ├── EditProfileModal.jsx  # Profile creation/edit (gasless)
│   │   │   ├── ConnectWalletButton.jsx # Privy login button
│   │   │   ├── FollowButton.jsx      # Follow/unfollow (gasless)
│   │   │   ├── SearchModal.jsx       # Global search overlay
│   │   │   └── skeletons/            # Loading skeleton components
│   │   │
│   │   ├── hooks/                     # Custom React hooks
│   │   │   ├── usePrivyAuth.js       # Privy wrapper (ONLY Privy import)
│   │   │   ├── useSmartAccount.js    # ERC-4337 smart account init
│   │   │   ├── useContracts.js       # Contract interaction (AA-aware)
│   │   │   ├── useSearch.js          # Multi-source user search
│   │   │   ├── useFollow.js          # Follow state management
│   │   │   ├── usePosts.js           # Posts fetching from The Graph
│   │   │   ├── useSocialInteractions.js # Like/comment state
│   │   │   ├── usePresence.js        # Online/offline Firebase status
│   │   │   └── useNotifications.js   # Real-time push notifications
│   │   │
│   │   ├── context/
│   │   │   └── Web3Context.jsx       # Global auth/wallet state (V2 schema)
│   │   │
│   │   ├── services/
│   │   │   ├── profileService.js     # Profile reads (Graph+IPFS) and writes
│   │   │   ├── userMappingService.js # Firebase search index management
│   │   │   ├── faucetService.js      # POL faucet (EOA routing!)
│   │   │   ├── firebaseService.js    # Firebase CRUD + welcome tracking
│   │   │   ├── graphService.js       # The Graph GraphQL queries
│   │   │   ├── feedService.js        # Feed aggregation (Graph-based)
│   │   │   ├── tipService.js         # Tip record saving to Firebase
│   │   │   ├── trendingService.js    # Trending algorithm
│   │   │   └── walletService.js      # Wallet stats (tip totals, history)
│   │   │
│   │   ├── utils/
│   │   │   ├── smartAccount.js       # Permissionless + Pimlico init (pure)
│   │   │   └── migrateUsers.js       # One-time Firebase migration utility
│   │   │
│   │   └── config/
│   │       ├── firebase.js           # Firebase app initialization
│   │       ├── contracts.js          # Contract addresses (Amoy) and ABIs
│   │       └── pinata.js             # IPFS gateway configuration
│   │
│   └── .env                          # Frontend environment variables
│
├── backend/                           # Node.js Express server
│   ├── server.js                     # Main Express entry point
│   ├── routes/faucet.js              # POST /api/faucet — rate-limited proxy
│   └── routes/ipfs.js               # GET /api/ipfs/:hash — cached metadata
│
├── socio3-subgraph/                   # The Graph subgraph
│   ├── schema.graphql                # Entity definitions
│   ├── subgraph.yaml                 # Data sources and mappings
│   └── src/mapping.ts                # AssemblyScript event handlers
│
├── contracts/                         # Solidity source
├── scripts/                           # Deployment and utility scripts
├── test/                              # Smart contract tests (Hardhat)
│
├── README.md                          # This file
├── Socio3V2.md                        # V2 development journal and decisions
├── SOCIO3_PRIVY_AA_TIPPING_GUIDE.md  # Deep dive: EOA vs Smart Account
├── SOCIO3_BACKEND_SERVER.md           # Backend API reference
├── SOCIO3_THEGRAPH_INTEGRATION.md    # Subgraph setup and query guide
├── DEPLOYMENT_FRESH.md               # Fresh deployment checklist
├── BLOCKCHAIN_PROFILES.md            # Profile contract reference
├── FEATURES.md                        # Full feature list and status
├── deployment-addresses.json          # Current contract addresses
└── hardhat.config.js                  # Polygon Amoy network config
```

---

## 🚀 Setup Instructions

### Prerequisites

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Git**: For cloning repository
- **No MetaMask required** (optional — Privy handles all wallet creation)

### 1. Clone Repository

```bash
git clone https://github.com/atharvabaodhankar/socio3.git
cd socio3
```

### 2. Install Dependencies

```bash
# Root dependencies (Hardhat for contract dev)
npm install

# Frontend dependencies
cd frontend && npm install && cd ..

# Backend dependencies
cd backend && npm install && cd ..
```

### 3. Environment Configuration

#### Frontend `frontend/.env`

```bash
# ── Privy Auth (REQUIRED) ────────────────────────────────────────────
VITE_PRIVY_APP_ID=your_privy_app_id

# ── Pimlico (ERC-4337 Paymaster + Bundler) (REQUIRED for AA) ─────────
VITE_PIMLICO_API_KEY=your_pimlico_api_key

# ── Polygon Amoy RPC (optional — defaults to public endpoint) ─────────
VITE_RPC_URL=https://rpc-amoy.polygon.technology

# ── IPFS / Pinata (REQUIRED for media uploads) ────────────────────────
VITE_PINATA_API_KEY=your_pinata_api_key
VITE_PINATA_API_SECRET=your_pinata_api_secret
VITE_PINATA_JWT=your_pinata_jwt
VITE_PINATA_GATEWAY_URL=https://your-gateway.mypinata.cloud/ipfs/
VITE_PINATA_GATEWAY_TOKEN=your_gateway_token

# ── Firebase (REQUIRED for real-time features) ────────────────────────
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
VITE_FIREBASE_MEASUREMENT_ID=G-ABCDEFGHIJ

# ── Backend API (REQUIRED for faucet + IPFS cache) ────────────────────
VITE_BACKEND_URL=http://localhost:3001
```

#### Backend `backend/.env`

```bash
# ── Faucet Auth ───────────────────────────────────────────────────────
FAUCET_MASTER_PASSWORD=your_faucet_master_password
FAUCET_API_URL=https://faucet.polygon.technology/api/faucet

# ── Upstash Redis (IPFS metadata cache) ──────────────────────────────
UPSTASH_REDIS_REST_URL=https://your-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=your_upstash_token

# ── Server Config ────────────────────────────────────────────────────
PORT=3001
ALLOWED_ORIGINS=http://localhost:5173,https://socio3.vercel.app
```

#### Root `.env` (contract deployment only)

```bash
PRIVATE_KEY=your_deployer_wallet_private_key
```

### 4. Obtain API Keys

#### Privy (Auth + Embedded Wallets)
1. Visit [privy.io](https://privy.io) → Create account → New App
2. Enable **Embedded Wallets** in settings
3. Add your domain to allowed origins
4. Copy **App ID** → `VITE_PRIVY_APP_ID`

#### Pimlico (ERC-4337 Paymaster)
1. Visit [pimlico.io](https://pimlico.io) → Create account
2. Create API key → copy → `VITE_PIMLICO_API_KEY`
3. Ensure **Polygon Amoy** (chain id: 80002) is enabled
4. Set up a **Verifying Paymaster** policy to sponsor gas

#### Pinata (IPFS)
1. Visit [pinata.cloud](https://pinata.cloud) → Create account
2. API Keys → New Key → copy API Key, Secret, and JWT
3. Gateways → Create dedicated gateway → copy URL + token

#### Firebase
1. Visit [firebase.google.com](https://firebase.google.com) → New Project
2. Enable **Firestore Database** (production mode)
3. Project Settings → Add Web App → copy config values
4. Deploy Firestore indexes: `firebase deploy --only firestore:indexes`

### 5. Run Application

```bash
# Terminal 1: Start frontend (http://localhost:5173)
cd frontend && npm run dev

# Terminal 2: Start backend (http://localhost:3001)
cd backend && npm start
```

### 6. Verify Setup

1. Open `http://localhost:5173`
2. Click **Connect** → select **Continue with Google**
3. Check browser console for:
   ```
   [Firebase] Connected to production Firestore
   === Socio3 V2 Auth Diagnostics ===
   User Address (EOA): 0x...
   Smart Account Address (AA): 0x...
   Smart Account Ready: true
   ```
4. Two different addresses should appear — EOA ≠ Smart Account
5. Create a profile — it should complete without any MetaMask popup (gasless!)

---

## 🔐 Security Considerations

### Authentication

**Privy Embedded Wallets**:
- Private keys are stored in Privy's HSM (Hardware Security Module)
- Keys are never exposed to the application or browser
- Users authenticate via OAuth (Google) — no seed phrase management

**MetaMask**:
- Private keys isolated in MetaMask extension
- User approves each transaction explicitly
- No keys ever touch application code

### Faucet Anti-Abuse

- Rate limiting per wallet address (Firebase tracking)
- Master password stored server-side only (never in JS bundle)
- Cooldown period enforced per address per chain
- Faucet always routes to EOA to avoid Smart Account revert

### Smart Contract Security

- `onlyOwner` modifier on admin functions
- Checks-Effects-Interactions pattern in `tipPost()` (anti-reentrancy)
- Input validation on all contract write functions
- No upgradeable proxies — intentional simplicity for auditability

### Data Privacy

- All on-chain data (posts, follows, tips) is **public by design**
- Firebase data protected by security rules (users only write own data)
- IPFS content is permanently public — users should not upload private content
- Wallet addresses are pseudonymous (not anonymous)

---

## ⚙️ Design Decisions (V2)

### Why Privy + ERC-4337 Account Abstraction?

**Problem**: Web3 requires users to manage wallets, seed phrases, and gas fees — a massive barrier for mainstream adoption.

**Solution**: Privy handles wallet creation invisibly (Google login → embedded wallet). ERC-4337 + Pimlico sponsors gas for social actions. Users experience Web2-style UX with Web3 ownership.

**Trade-offs**:
- ✅ Zero onboarding friction — no MetaMask required
- ✅ 100% gasless social interactions
- ✅ All user data still on-chain — no lock-in
- ❌ Dependency on Privy (HSM) and Pimlico (paymaster)
- ❌ Two-address identity model adds developer complexity

### Why Polygon Amoy (vs Sepolia)?

Socio3 V2 runs on **Polygon Amoy** (Polygon's testnet):
- EVM-compatible — same Solidity contracts, Ethers.js, Viem
- Pimlico has mature Amoy support (chain ID: 80002)
- Lower latency than Ethereum testnets (~2s blocks)
- Larger ecosystem of Polygon tooling

### Why The Graph for Feeds?

Direct RPC calls to `getAllPosts()` hit rate limits and are O(n) on the contract — unusable at scale. The Graph indexes every `PostCreated`, `UserFollowed`, `PostLiked` event in real time and serves them via GraphQL with sub-second response times.

### Why Dual Tipping Paths (SmartAccountClient vs Signer)?

Privy users tip via their Smart Account (which is a contract). The paymaster covers gas, but the tip value itself must come from the Smart Account's native balance. MetaMask users tip directly via `signer.sendTransaction()`. Both paths are handled transparently in `TipModal.jsx` and `useContracts.js`.

### Why Send Faucet to EOA Not Smart Account?

The standard Polygon faucet sends a plain native transfer with a fixed ~25,000 gas limit. When the recipient is an already-deployed Smart Account contract, its `receive()` function delegates to the ERC-4337 SimpleAccount implementation, consuming >25,000 gas → **transaction reverts**. Sending to the EOA (a plain address) always succeeds. Users then bridge funds to their Smart Account via the Wallet page in one click.

---

## 📡 API Reference

### Backend Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/faucet` | Request test POL — proxies to Polygon faucet with auth |
| `GET` | `/api/ipfs/:hash` | Fetch IPFS metadata — Redis-cached (7-day TTL) |
| `GET` | `/api/health` | Server health check |

See [SOCIO3_BACKEND_SERVER.md](./SOCIO3_BACKEND_SERVER.md) for full API docs.

### The Graph Queries

See [SOCIO3_THEGRAPH_INTEGRATION.md](./SOCIO3_THEGRAPH_INTEGRATION.md) for all GraphQL queries and subgraph schema.

---

## 🔗 Links & Resources

### Live Application
- **Production URL**: [socio3.vercel.app](https://socio3.vercel.app)
- **Network**: Polygon Amoy Testnet (Chain ID: 80002)
- **Deployment**: Vercel (auto-deploy on `main` branch push)

### Smart Contract Addresses (Polygon Amoy)

| Contract | Address | Explorer |
|----------|---------|---------|
| PostContract | `0x5d5C1d313f580027204e04E8D4E3162f37A661CF` | [View on OKLink](https://www.oklink.com/amoy/address/0x5d5C1d313f580027204e04E8D4E3162f37A661CF) |
| SocialContract | `0xedb788eb4c9D5B0919C9e9c81947B8417FF57788` | [View on OKLink](https://www.oklink.com/amoy/address/0xedb788eb4c9D5B0919C9e9c81947B8417FF57788) |
| ProfileContract | `0x314FBc86715eD6a8f07C775e775CD4E61CF903Df` | [View on OKLink](https://www.oklink.com/amoy/address/0x314FBc86715eD6a8f07C775e775CD4E61CF903Df) |
| EntryPoint (ERC-4337 v0.6) | `0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789` | — |

### Key Documentation

| Document | Description |
|----------|-------------|
| [Socio3V2.md](./Socio3V2.md) | V2 development journal, decisions, and known issues |
| [SOCIO3_PRIVY_AA_TIPPING_GUIDE.md](./SOCIO3_PRIVY_AA_TIPPING_GUIDE.md) | EOA vs Smart Account deep dive |
| [SOCIO3_BACKEND_SERVER.md](./SOCIO3_BACKEND_SERVER.md) | Backend API reference |
| [SOCIO3_THEGRAPH_INTEGRATION.md](./SOCIO3_THEGRAPH_INTEGRATION.md) | The Graph subgraph docs |
| [DEPLOYMENT_FRESH.md](./DEPLOYMENT_FRESH.md) | Clean deployment checklist |
| [BLOCKCHAIN_PROFILES.md](./BLOCKCHAIN_PROFILES.md) | Profile contract reference |
| [FEATURES.md](./FEATURES.md) | Feature list and implementation status |
| [MIGRATION_REPORT.md](./MIGRATION_REPORT.md) | V1 → V2 migration notes |

### External Documentation
- [Privy Docs](https://docs.privy.io/)
- [Permissionless.js Docs](https://docs.pimlico.io/permissionless)
- [Pimlico Paymaster Docs](https://docs.pimlico.io/infra/paymaster)
- [The Graph Docs](https://thegraph.com/docs/)
- [Viem Docs](https://viem.sh/)
- [Ethers.js v6 Docs](https://docs.ethers.org/v6/)
- [Polygon Amoy Docs](https://polygon.technology/polygon-pos)

---

## 🐛 Troubleshooting

### Smart Account not initializing?
- Check `VITE_PIMLICO_API_KEY` is set and valid
- Verify Pimlico dashboard has Polygon Amoy (80002) enabled
- Look for `[SmartAccount] Init failed:` in console

### Tips reverting with "UserOperation reverted during simulation"?
- Smart Account has 0 POL balance
- Go to **Wallet page** → Request test POL from faucet (sent to EOA)
- Bridge from EOA to Smart Account using the bridge card
- Smart Account needs POL balance equal to tip amount (gas is sponsored, tip value is not)

### Faucet POL not appearing in Smart Account?
- **Expected behavior** — faucet sends to EOA, not Smart Account
- POL will be in your **Privy owner wallet** (EOA) balance on Wallet page
- Use the "Bridge to Smart Account" card to transfer it

### Search not finding a user?
- Visit their profile page — self-healing `createUserMapping()` runs automatically
- Their profile must exist on The Graph (may take a few seconds after creation)
- Firebase `users` document may not exist if they never updated profile after V2 launch

### MetaMask not connecting?
- Ensure MetaMask is on **Polygon Amoy** network (chain ID: 80002)
- Add network in MetaMask: RPC `https://rpc-amoy.polygon.technology`, Explorer `https://oklink.com/amoy`
- Clear browser cache and reconnect

### Gasless transactions failing?
- Check Pimlico paymaster policy hasn't expired
- Verify Pimlico account has sufficient sponsorship credits
- Check that `smartAccountClient.paymaster` is set (not null)

---

## 🎯 Contact & Contributions

### Contributing

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Follow** developer rules in this README (especially faucet → EOA, writeContract not sendTransaction)
4. **Test** with both Privy social login AND MetaMask
5. **Submit** pull request with description of changes

### Code Guidelines
- All `useWeb3()` consumers should handle `!smartAccountClient` (MetaMask fallback)
- New contract writes: always dual-path (smartAccountClient || signer)
- New faucet calls: always `privyUserAddress || account`
- Add JSDoc comments for all service functions
- Update this README and relevant docs if adding features

---

## 🏷️ Quick Reference

### Common Commands

```bash
# Start frontend dev server
cd frontend && npm run dev

# Start backend dev server
cd backend && npm start

# Build frontend for production
cd frontend && npm run build

# Compile contracts
npx hardhat compile

# Run contract tests
npx hardhat test

# Deploy contracts to Amoy
npx hardhat run scripts/deploy-all.js --network amoy
```

### Environment Variables Quick Reference

```bash
# Frontend (required)
VITE_PRIVY_APP_ID=           # Privy app ID (auth)
VITE_PIMLICO_API_KEY=        # Pimlico (ERC-4337 paymaster)
VITE_PINATA_JWT=             # IPFS uploads
VITE_FIREBASE_API_KEY=       # Firebase connection
VITE_BACKEND_URL=            # Backend API base URL

# Backend (required)
FAUCET_MASTER_PASSWORD=      # Faucet API auth
UPSTASH_REDIS_REST_URL=      # Redis cache URL
UPSTASH_REDIS_REST_TOKEN=    # Redis auth token
```

### Key Files to Know

| File | Why Important |
|------|--------------|
| `frontend/src/context/Web3Context.jsx` | Global wallet state — V2 schema |
| `frontend/src/utils/smartAccount.js` | ERC-4337 init — never modify paymaster setup |
| `frontend/src/services/faucetService.js` | Faucet routing — always EOA |
| `frontend/src/components/TipModal.jsx` | Tips — dual Privy/MetaMask paths |
| `frontend/src/config/contracts.js` | Contract addresses and ABIs |
| `frontend/src/services/graphService.js` | All The Graph GraphQL queries |

---

**Built with ❤️ for the decentralized future**

*Socio3 V2 proves that Web3 UX can be just as smooth as Web2 — no seed phrases, no gas anxiety, no technical barriers. Users own their content, communities govern themselves, and creators are fairly rewarded.*

---

*Last Updated: May 30, 2026 — V2 (Privy + ERC-4337 + Pimlico + Polygon Amoy)*