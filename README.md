# Socio3

> [!WARNING]
> **This project is retired and no longer maintained.** The repository is kept as a public record of how Socio3 V2 was built. The contracts live on a testnet (Polygon Amoy), the hosted services may be switched off at any time, and issues or pull requests will not be answered.
>
> TODO (owner): add the date the project was retired and a line about what comes next, if anything.

Socio3 is an Instagram-style social app built on Web3. Posts, follows, likes and tips are recorded by smart contracts, media lives on IPFS, and users can sign in with Google or email and use the app without paying gas.

This README explains what Socio3 V2 is, how it worked, and how the repository is laid out. For known problems and lessons learned, see [`docs/retrospective/README.md`](docs/retrospective/README.md).

---

## Contents

- [Versions](#versions)
- [How V2 worked](#how-v2-worked)
- [Repository layout](#repository-layout)
- [Smart contracts](#smart-contracts)
- [Backend API](#backend-api)
- [Running it locally](#running-it-locally)
- [Documentation](#documentation)

---

## Versions

| Version | Network | What changed |
|---|---|---|
| **V1** | Ethereum Sepolia | React app talking straight to the contracts through MetaMask. No backend. Feeds were built by reading the chain directly. |
| **V2** | Polygon Amoy (chain 80002) | Contracts redeployed to Amoy. Feeds read from a subgraph on The Graph. An Express backend was added for the IPFS cache and faucet. Login moved to Privy, with gasless ERC-4337 smart accounts sponsored by Pimlico. |
| **V2, later additions** | Polygon Amoy | AI captions and hashtags (Groq), "Sparks" (an off-chain tipping currency bought with INR through PayU and paid out over UPI), a React Native app in `mobile/`, and a round of security hardening (authenticated Sparks routes, locked-down Sparks collections in Firestore). |

The V1 → V2 history is told in [`docs/archive/MIGRATION_REPORT.md`](docs/archive/MIGRATION_REPORT.md) and [`docs/archive/V2_MIGRATION_PLAN.md`](docs/archive/V2_MIGRATION_PLAN.md).

---

## How V2 worked

![Socio3 V2 architecture](docs/images/architecture-2026-06.png)

### The pieces

| Part | Technology | Job |
|---|---|---|
| Web app (`frontend/`) | React 19, Vite, Tailwind CSS v4, ethers v6, viem | The user interface |
| Mobile app (`mobile/`) | Expo, React Native, TypeScript | A second client that uses the same contracts, subgraph and backend |
| Login | Privy | Google, email or an external wallet. Google and email users get a Privy embedded wallet. |
| Gasless writes | permissionless.js + Pimlico (bundler and paymaster), EntryPoint v0.6 | Turns the embedded wallet into an ERC-4337 smart account whose gas is sponsored |
| Contracts (`contracts/`) | Solidity, Hardhat | Posts and reports, likes/follows/tips, profiles and usernames |
| Indexing (`socio3-subgraph/`) | The Graph | Indexes contract events so feeds and profiles load with one GraphQL query |
| Media | IPFS via Pinata | Images, videos and post/profile metadata JSON |
| Backend (`backend/`) | Node.js, Express, Upstash Redis, Firebase Admin | IPFS upload and cache, faucet proxy, feed ranking, AI, Sparks and PayU |
| Real-time data | Firebase Firestore | Comments, chat, presence, notifications, search index, Sparks ledger |

### Two addresses per user

A Google or email user has two addresses:

| Address | What it is | Used for |
|---|---|---|
| **EOA** (`privyUserAddress`) | The Privy embedded wallet | Signs user operations. Receives faucet POL. |
| **Smart account** (`account`, `smartAccountAddress`) | An ERC-4337 `SimpleSmartAccount` | The user's on-chain identity. Posts, follows and tips belong to this address. |

Users who sign in with an external wallet such as MetaMask do not get a smart account. For them `account` is the wallet address and they pay their own gas.

All of this is exposed by `useWeb3()` from [`frontend/src/context/Web3Context.jsx`](frontend/src/context/Web3Context.jsx). [`docs/PRIVY_AA_TIPPING_GUIDE.md`](docs/PRIVY_AA_TIPPING_GUIDE.md) explains why faucet POL is sent to the EOA (a deployed smart account cannot receive the faucet's fixed-gas transfer) and how users move it across.

### Writing data (for example, creating a post)

1. The browser uploads the file to the backend (`POST /api/ipfs/upload`). The backend checks images for NSFW content, pins the file to Pinata and returns the IPFS hash.
2. The post metadata JSON is pinned the same way.
3. The app calls `PostContract.createPost(hash)`:
   - smart-account users: `smartAccountClient.writeContract(...)`, with gas paid by the Pimlico paymaster;
   - external-wallet users: an ethers signer, with gas paid by the user.
4. The contract emits `PostCreated`. The subgraph indexes it and the post shows up in feeds.
5. In the background the backend asks Groq for a description, hashtags and alt text (`POST /api/ai/enrich-post`) and stores them in Firestore for search.

Likes, follows, reports and profile updates work the same way (see `frontend/src/hooks/useContracts.js` and `frontend/src/services/profileService.js`).

### Reading data

- **Feeds, profiles, explore:** GraphQL queries to the subgraph (`frontend/src/services/graphService.js`), then IPFS metadata through the backend cache (`GET /api/ipfs/:hash`, cached in Redis).
- **Ranked and trending feeds:** `GET /api/feed/ranked` and `GET /api/feed/trending` on the backend.
- **Comments, chat, presence, notifications, user search:** Firestore, mostly with live listeners.

### Tipping

There were two ways to tip a creator:

- **POL (on-chain):** `SocialContract.tipPost` for a post, or a direct transfer from a profile. The tip amount comes from the smart account's balance; the gas is sponsored.
- **Sparks (off-chain):** users buy Sparks with INR through PayU (`/api/payu/*`). Tips, the welcome bonus and balances are kept in Firestore by the backend (`/api/sparks/*`). Creators withdraw Sparks to a UPI ID through PayU Payouts. Pack prices are defined on the server in [`backend/config/sparksPacks.js`](backend/config/sparksPacks.js).

### Moderation

Anyone can report a post on-chain with `PostContract.reportPost`. The contract removes a post automatically once it reaches its report threshold (see `_checkAutoRemoval` in [`contracts/PostContract.sol`](contracts/PostContract.sol)), and the contract owner can remove posts from the Admin page. Removal is permanent.

---

## Repository layout

```
.
├── contracts/            Solidity: PostContract, SocialContract, ProfileContract
├── scripts/              Hardhat deploy and maintenance scripts
├── ignition/             Hardhat Ignition modules
├── test/                 Contract tests (Hardhat)
├── hardhat.config.js     Networks: sepolia (V1), amoy (V2), localhost
├── deployment-addresses.json   Current (Amoy) contract addresses
├── deployment-info.json        Older Sepolia deployment (V1), written by scripts/deployFresh.js
├── update-contracts.js   Copies addresses and the PostContract ABI into frontend/src/config/contracts.js
├── setup.js              `npm run setup`: installs dependencies
│
├── frontend/             Web app (React + Vite + Tailwind)
│   └── src/
│       ├── pages/        One component per route (Home, Explore, Profile, Upload, Wallet, Messages, Admin, ...)
│       ├── components/   UI: PostCard, TipModal, SparksModal, EditProfileModal, ...
│       ├── hooks/        usePrivyAuth, useSmartAccount, useContracts, useFeed, ...
│       ├── context/      Web3Context: the single source of wallet/identity state
│       ├── services/     The Graph, Firestore, backend and contract helpers
│       ├── config/       Contract addresses and ABIs, Firebase, Pinata
│       └── utils/        Smart account setup, Sparks helpers
│
├── backend/              Express API
│   ├── server.js         App setup, CORS, rate limits, route mounting, PayU reconcile timer
│   ├── routes/           ipfs, faucet, feed, ai, payu, sparks
│   ├── services/         Redis, Firestore, The Graph, Groq, PayU, Sparks ledger
│   ├── middleware/auth.js  Verifies Privy access tokens
│   ├── config/           Sparks pack prices
│   ├── backfill.js       One-off script: AI metadata for existing posts
│   └── tests/            Node test scripts (`npm test`)
│
├── socio3-subgraph/      The Graph subgraph (schema, mappings, ABIs)
├── mobile/               Expo / React Native app (TypeScript)
│
├── firestore.rules       Firestore security rules
├── firestore.indexes.json
├── firebase.json
└── docs/                 Design notes, reviews and archived planning documents
```

---

## Smart contracts

Deployed on **Polygon Amoy** (chain ID 80002). The same addresses are in [`deployment-addresses.json`](deployment-addresses.json), [`frontend/src/config/contracts.js`](frontend/src/config/contracts.js) and [`socio3-subgraph/subgraph.yaml`](socio3-subgraph/subgraph.yaml).

| Contract | Address | Purpose |
|---|---|---|
| PostContract | [`0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4`](https://amoy.polygonscan.com/address/0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4) | Posts, reports, automatic and manual removal |
| SocialContract | [`0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E`](https://amoy.polygonscan.com/address/0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E) | Follows, likes, POL tips |
| ProfileContract | [`0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b`](https://amoy.polygonscan.com/address/0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b) | Profiles and unique usernames |
| EntryPoint (ERC-4337 v0.6) | `0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789` | Standard EntryPoint used by the smart accounts |

The V1 Sepolia addresses are kept in `deployment-info.json` for reference only.

---

## Backend API

All routes are mounted in [`backend/server.js`](backend/server.js).

| Method | Path | What it does | Auth |
|---|---|---|---|
| GET | `/health` | Health check (also reports Redis status) | none |
| GET | `/api/ipfs/:hash` | IPFS metadata through the Redis cache | none |
| POST | `/api/ipfs/upload` | Upload a file to Pinata, with an NSFW check for images | Privy token required |
| POST | `/api/faucet` | Request test POL (the faucet password stays on the server) | none |
| GET | `/api/faucet/status` | Passes through the upstream faucet's status | none |
| GET | `/api/feed/trending` | Trending posts | none |
| GET | `/api/feed/ranked` | Personalised ranked feed | none |
| POST | `/api/feed/interaction` | Log a user interaction to build interest profiles for ranking | none |
| POST | `/api/ai/suggest` | Caption, hashtag and topic suggestions (Groq) | none |
| POST | `/api/ai/enrich-post` | Background AI metadata and moderation for a new post | none |
| POST | `/api/payu/initiate` | Start a Sparks purchase | none |
| POST | `/api/payu/callback` | PayU browser redirect after payment | PayU hash |
| POST | `/api/payu/webhook` | PayU server-to-server notification | re-verified with PayU |
| POST | `/api/payu/simulate-success` | Test-only purchase simulation (needs `ENABLE_PAYU_SIMULATION=true`, never in production) | none |
| GET | `/api/sparks/balance/:address` | Sparks balance | none |
| GET | `/api/sparks/transactions/:address` | Sparks history | none |
| GET | `/api/sparks/top-supporters/:creatorAddress` | Top tippers for a creator | none |
| POST | `/api/sparks/claim-welcome` | One-time welcome Sparks | Privy token (`requireAuth`) |
| POST | `/api/sparks/tip` | Tip a creator in Sparks | Privy token (`requireAuth`) |
| POST | `/api/sparks/withdraw` | Withdraw Sparks to UPI | Privy token (`requireAuth`) |

`requireAuth` only rejects requests that have no token when `REQUIRE_AUTH=true`; see [`backend/middleware/auth.js`](backend/middleware/auth.js) and finding F2 in [`docs/STATE_MACHINES.md`](docs/STATE_MACHINES.md).

TODO (owner): say where the backend was hosted. The code comments mention both Railway and Render behind Cloudflare, so this README does not pick one.

---

## Running it locally

You need Node.js 18 or later. Each part has its own `package.json`.

```bash
npm install                       # Hardhat (repo root)
cd frontend && npm install        # web app
cd ../backend && npm install      # API
cd ../mobile && npm install       # mobile app (optional)
```

Copy each `.env.example` to `.env` and fill it in: [`frontend/.env.example`](frontend/.env.example), [`backend/.env.example`](backend/.env.example), [`mobile/.env.example`](mobile/.env.example) and the root [`.env.example`](.env.example) (contract deployment only). The variable names in those files are the ones the code reads; for example the web app finds the backend through `VITE_SERVER_URL`.

```bash
cd backend && npm run dev         # API on http://localhost:3001
cd frontend && npm run dev        # web app on http://localhost:5173
cd mobile && npx expo start       # mobile app
```

Other commands:

| Where | Command | What it does |
|---|---|---|
| root | `npx hardhat compile` / `npx hardhat test` | Compile and test the contracts |
| root | `npx hardhat run scripts/deploy-all.js --network amoy` | Deploy the contracts to Amoy |
| frontend | `npm run build`, `npm run lint` | Production build, ESLint |
| backend | `npm test` | Security and IPFS upload tests |
| backend | `npm run test:emulator` | Payment tests against the Firestore emulator |
| socio3-subgraph | `npm run codegen && npm run build` | Build the subgraph |

You will need your own Privy app, Pimlico API key (with Amoy enabled and a sponsorship policy), Pinata account, Firebase project and Upstash Redis database. PayU, Groq and JigsawStack keys are only needed for Sparks purchases, AI features and NSFW checks.

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/retrospective/README.md`](docs/retrospective/README.md) | History, architecture, known limitations and bugs, lessons learned |
| [`docs/STATE_MACHINES.md`](docs/STATE_MACHINES.md) | Review of the risky multi-step flows (Sparks, PayU, login, uploads, likes, ...) and which problems were fixed |
| [`docs/PRIVY_AA_TIPPING_GUIDE.md`](docs/PRIVY_AA_TIPPING_GUIDE.md) | The EOA vs smart account model, and how faucet POL and tips are routed |
| [`docs/archive/`](docs/archive/README.md) | Historical planning documents and build logs (V1 design, feature catalogue, V2 migration plan, backend and The Graph plans) |
| [`docs/reports/`](docs/reports/) | Architecture whitepaper and technical evaluation report (PDF) |

TODO (owner): add a license before treating this repository as reusable code. No license is included yet.
