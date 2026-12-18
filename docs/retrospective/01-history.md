# 01. History: V1 to V2 and after

This timeline comes from `git log` (276 commits on `main` up to `b8e4965`, 17 December 2026) and from reading the code at the tags and commits named below. The "why" for each step is taken from the commit messages and from the planning documents committed alongside the code (`Socio3V2.md`, `SOCIO3_BACKEND_SERVER.md`, `SOCIO3_THEGRAPH_INTEGRATION.md`). Where those documents state goals or speed numbers, they are reported as goals, not as measured facts.

To read V1 code: `git show v1.1.0:<path>` (for example `git show v1.1.0:frontend/src/context/Web3Context.jsx`).

## Commit activity at a glance

| Month | Commits | What happened |
|---|---:|---|
| 2025-10 | 86 | V1 built: contracts, React app, Firebase, profiles, tipping, search, feed |
| 2025-11 | 4 | Redeploys, diagrams |
| 2026-01 | 16 | Faucet and welcome gift, upload page reworks, chat |
| 2026-02 | 18 | Messaging and UI reworks; tags `v1.0.0` and `v1.1.0` |
| 2026-03 | 4 | Unread messages; move to Polygon Amoy |
| 2026-04 | 25 | The Graph and the Express backend (all on 1 April) |
| 2026-05 | 30 | Skeleton loaders; Privy and smart accounts (27 commits on 30 May) |
| 2026-06 | 30 | Subgraph v2, Groq AI, ranked feeds, static pages (all on 8 June) |
| 2026-07 to 2026-10 | 17 | Small UI and upload changes; Sparks and UPI withdrawals (24 October) |
| 2026-11 | 31 | Sparks UI and PayU payouts; mobile app built in three days; backend hardening |
| 2026-12 | 15 | Fixes and docs done with Claude Code; PRs #1 to #6 |

Work came in bursts: 8 days account for 174 of the 276 commits (10 Oct 2025: 25, 18 Oct: 19, 20 Jan 2026: 15, 7 Feb: 18, 1 Apr: 25, 30 May: 27, 8 Jun: 30, 20 Nov: 15).

Authors in the log: the owner (two git identities, 240 commits), a second contributor who built the mobile app and the first backend hardening pass (25 commits, 18 to 20 November 2026), a third contributor who added chat (2 commits, January 2026), and Claude Code (9 commits, December 2026).

## V1: Sepolia, MetaMask, no backend (10 October 2025 to 7 February 2026)

**10 October 2025, day one (25 commits).** Hardhat project, `PostContract` and `SocialContract`, a Vite + React + Tailwind frontend with Home, Explore, Profile, Upload and Wallet pages, Pinata uploads, Firebase for social data, then `ProfileContract` (`68dc811`). The same day the project was switched to ES modules (`4d180a1`) and straight back to CommonJS (`8183530`). Firebase rules were committed fully open on day one (`2ef31d7`: `match /{document=**} { allow read, write: if true; }`).

**18 to 21 October.** Wallet connection and network checking, modal system, double-tap likes, on-chain POL tipping with Firestore tip notifications, saved posts, liked posts, post settings, trending creators, a feed hook, then a dark-theme restyle. Several debug components were added and removed within days (`AccountDebugger` in `6e1fb1f` / `ea76d25`, `ContractStatus` in `2cea241` / `f2a72a7` and again in `61c84bc` / `ff53915`).

**22 October to 20 November.** Vercel routing, post reporting with on-chain auto-removal (`43b2ddc`), redeploys of the contracts, architecture diagrams.

**20 January 2026 (15 commits).** A Sepolia faucet and "welcome gift" for new users (`f1d01c2` to `2efea65`). The faucet password was read from `VITE_FAUCET_MASTER_PASSWORD` in `frontend/src/services/faucetService.js`, so it was included in the public website bundle. The upload page was reimplemented three times in a row with near-identical messages (`c4033e9`, `b52a8c8`, `d5ed724`).

**29 January.** Chat added by a third contributor (`2d39077`, 12 files, 14,573 lines added, most of it `package-lock.json`). This commit also added the "TEMPORARY: Open rules for local testing" comment to `firestore.rules`.

**7 February (18 commits).** Navbar, Messages, PostCard, tipping and welcome-gift components re-implemented in a long run of commits with overlapping messages ("Implement real-time messaging functionality…", "add Messages page…", "Implement a full-featured messaging system…"). Both release tags point at this day: `v1.0.0` at `6bddf65` and `v1.1.0` at `c68ce11`.

### What V1 looked like (read from `v1.1.0`)

- Network: Sepolia (chain 11155111, `frontend/src/config/contracts.js` at `v1.1.0`).
- Wallet: MetaMask only, through `window.ethereum` (`frontend/src/context/Web3Context.jsx` at `v1.1.0`).
- Reads straight from chain: `postContract.getAllPosts()` in `usePosts.js`, and one `socialContract.isFollowing()` call per author in `feedService.js`.
- Social data in Firestore with open rules: comments, likes, tips history, saved posts, post settings, welcome gifts, chats.
- Browser-held secrets: `VITE_PINATA_JWT`, `VITE_PINATA_API_KEY`, `VITE_PINATA_API_SECRET`, `VITE_JIGSAWSTACK_API_KEY` (NSFW check) and `VITE_FAUCET_MASTER_PASSWORD`. Every `VITE_` variable is copied into the public JavaScript bundle.

## Transition: Amoy, The Graph, backend (27 March to 1 April 2026)

**27 March.** Unread-message counts and a postId type fix.

**31 March: move to Polygon Amoy (`c463368`).** New deployments of the same three contracts on Amoy (addresses in `deployment-addresses.json`, chain 80002), a POL faucet instead of Sepolia ETH, and a `getPostsPaginated` function added to `PostContract`. Commit message: "Migrate to Polygon Amoy testnet and enhance post pagination". `TODO(owner):` the reason for leaving Sepolia is not in the commit; please add it.

**1 April (25 commits): The Graph and the Express backend.** Problems the plan named (`SOCIO3_THEGRAPH_INTEGRATION.md`, `SOCIO3_BACKEND_SERVER.md`):
- `getAllPosts()` loads every post, and per-author `isFollowing()` calls do not scale.
- `eth_getLogs` event queries hit RPC block-range limits on Amoy.
- IPFS metadata was fetched on every page load.
- The faucet password was in the browser bundle.

What was built: the `socio3-subgraph/` package (schema, mappings, ABIs, and also its generated `build/` and `generated/` output), GraphQL versions of the feed, follow, profile and trending hooks, and `backend/` with Upstash Redis, an IPFS metadata cache (`/api/ipfs/:hash`) and a faucet proxy (`/api/faucet`) that keeps the password server-side (`45df5b6`). Two commits are titled "install and update project dependencies in node_modules" (`3ce66cc`, `2bd766b`).

## V2: Privy and gasless smart accounts (24 May to 8 June 2026)

**24 May.** Skeleton loaders and a new landing page.

**30 May (27 commits): Privy + ERC-4337.** Planned in `Socio3V2.md` (added that day, 2,021 lines, written as a "context file for antigravity", an AI coding tool). Goals stated in the plan: Google and email login with embedded wallets so users never need MetaMask or seed phrases, and gasless social actions through a Pimlico bundler and paymaster. What landed:
- `frontend/src/hooks/usePrivyAuth.js`, `useSmartAccount.js`, `utils/smartAccount.js` (permissionless `toSimpleSmartAccount`, EntryPoint v0.6, Pimlico).
- `useContracts.js` rewritten so every write tries the smart account first and falls back to an ethers signer.
- `Web3Context.jsx` rewritten so `account` is the smart account address once it is ready, and the Privy wallet address before that.
- A Wallet page button to move POL from the embedded wallet (EOA) to the smart account. The reason is in a code comment: the external faucet's transfers revert when sent to a deployed smart account, so the welcome POL goes to the EOA instead (`frontend/src/components/EditProfileModal.jsx:271-276`).
- A Firestore user index for search (`userMappingService.js`).

Most of these 27 commits change exactly one file, and 19 of the 27 messages say "implement/integrate ERC-4337 smart account…" in slightly different words, so the messages say little about each diff.

**8 June (30 commits): AI, ranking, subgraph v2, static pages.**
- Subgraph re-initialised with a `PostMetadata` IPFS file data source to extract hashtags and mentions (`socio3-subgraph/src/mapping.ts:217-249`).
- Backend: Groq AI suggestions and post enrichment (`backend/routes/ai.js`, `services/groq.js`), ranked and trending feeds (`backend/routes/feed.js`), interest profiles, Firestore search indexing, a `backfill.js` script.
- Frontend: AI suggestions on the upload page, a search index written from the client (`postSearchService.js`), and new static pages: Protocol, Docs, Security, Governance (`frontend/src/pages/`). The Governance page simulates voting in local state (`frontend/src/pages/Governance.jsx:76`, "Simulate smart contract interaction").

**July to September.** A Pinata upload rework with compression (`859da91`), Groq API key rotation (`f8ec8de`), an Architecture page, landing video, and repeated edits to PostCard, PostModal and Upload. Several commit messages describe much larger work than the diff (for example `1caaecf` "initialize frontend project with Vite, React…" changes 2 files; `ec0683e` "initialize React app with PrivyProvider…" changes 5 lines).

## After V2: money, mobile and hardening (October to December 2026)

**24 October: Sparks (`8b7dde8`, 17 files, about 2,900 lines added).** An off-chain token stored in Firestore: buy packs with rupees through PayU, tip creators with no gas, withdraw to a UPI ID. The commit message calls it "creator earnings and withdrawal system". `TODO(owner):` record why an off-chain token was chosen over on-chain POL tips (gas-free tips and an Indian rupee on-ramp are the likely reasons, but neither is written down).

**3 November (6 commits).** Sparks UI overhaul, automated PayU payouts ("Option B"), payout receipts, a top-supporters leaderboard and "SuperComments" (comments that carry a Sparks tip). The same day, `3ed101d` fixes a temporal-dead-zone crash on the Profile page and duplicate modals.

**18 to 20 November: mobile app and backend hardening.** The Expo React Native app was built in phases in three days by a second contributor: UI on mock data first (`a47f2cb`), then The Graph, real Sparks and IPFS (`e3f5172`, `e51856e`), then Privy Google login and smart accounts (`cb50420`), then phase 8A to 8I real integrations, then EAS build configuration. The mock services are still in the tree (`mobile/src/services/mock/`, 508 lines, imported by nothing outside that folder). The same contributor added backend Privy auth middleware, Firestore transactions for balances, rate limits and Helmet (`0d068da`, 15 files, about 4,700 lines added). The web app did not send login tokens yet, so the middleware let tokenless requests through.

**16 and 17 December: fixes with Claude Code (PRs #1 to #6).** Sparks UI restyle, POL tips saved to the inbox, `STATE_MACHINES.md` (a review of implicit state machines, written at `9e99f37`), and one large security commit (`7fb3468`, 32 files): Firestore rules that lock the money collections, server-side pack prices, a PayU webhook and reconciliation job, uploads and NSFW checks moved behind the backend with login required, withdrawals held for review when the outcome is unknown, the web app sending Privy tokens, and payment and withdrawal tests against the Firestore emulator. Last fixes: 429 responses that looked like CORS errors (`33b941d`), and mobile Google sign-in errors and Privy client config (`60f9f7c`, `32c5e6c`).

Until `7fb3468` (16 December 2026), the web app still uploaded to Pinata and called JigsawStack from the browser with `VITE_PINATA_JWT` and `VITE_JIGSAWSTACK_API_KEY` (`git show 9e99f37:frontend/src/config/pinata.js`), and Firestore was fully open, including Sparks balances and payment data.

## Where the history shows churn

- **The same files, over and over.** Most-changed files: `frontend/src/pages/Profile.jsx` (42 commits), `components/PostCard.jsx` (39), `components/PostModal.jsx` (27), `App.jsx` (27), `pages/Upload.jsx` (25), `pages/Home.jsx` (24). These are also the largest files today (see [06-code-quality.md](06-code-quality.md)).
- **Re-implementations in a row.** Upload page three times on 20 January; messaging several times on 7 February; smart-account files several times on 30 May (for example `Wallet.jsx` in `d9c293b`, `fe5cbba`, `4c973c1`; `EditProfileModal.jsx` in `d9e8086`, `65dbd29`, `02f4bcb`).
- **Features replaced but not removed.** The V1 welcome gift (`WelcomeGiftModal.jsx`, `useWelcomeGift.js`, `FaucetButton.jsx`, `GiftNotification.jsx`) was superseded by the Sparks welcome claim and is no longer imported. The on-chain `tipPost` path was replaced by a plain POL transfer in `TipModal.jsx`, but the old `handleTip` handlers remain in `PostCard.jsx:123` and `PostModal.jsx:199` with nothing calling them. The V1 RPC-based `trendingService.js` is only imported by a test script.
- **Add, remove, add again.** Debug components (`ContractStatus` twice, `AccountDebugger`), the ES modules switch, the "Network Showing component".
- **Commit messages that do not match diffs.** 264 of 276 messages use conventional prefixes (`feat:`, `fix:`), but many are generic and repeated, and 76 commits touch exactly one file. Reading `git log` alone does not tell you what changed.
- **Security last.** Secrets in the browser from October 2025, open database from October 2025, backend auth in November 2026 (optional), locked money collections in December 2026.
- **Generated files committed.** `socio3-subgraph/build/` and `socio3-subgraph/generated/` (16 files) are in git.

`TODO(owner):` if any of these phases had a deadline or event behind them (for example a demo or competition), add it here; the repo does not say.
