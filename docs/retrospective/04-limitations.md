# 04. Limitations by design

These are limits that come from how V2 was designed, not from individual bugs (bugs are in [05-known-issues.md](05-known-issues.md)). Each item cites the code that shows it.

## 1. Testnet only

- Every client and the backend are hardwired to Polygon Amoy, chain 80002 (`frontend/src/main.jsx:28-29`, `frontend/src/hooks/useContracts.js:10`, `backend/services/smartAccount.js:12`, `mobile/src/config/env.ts`). POL on Amoy has no value.
- The contracts have no upgrade path and no migration tools; moving networks (Sepolia to Amoy) meant redeploying and leaving all earlier data behind (`deployment-info.json` still describes the Sepolia deployment).
- At the same time, Sparks are bought and withdrawn in real Indian rupees. A testnet social graph was combined with a real-money ledger.

## 2. Dependence on hosted vendors

Socio3 V2 cannot run without these accounts and keys. None of them is self-hosted, and there is no fallback for most.

| Vendor | Used for | What happens without it |
|---|---|---|
| Privy | Login, embedded wallets, backend token checks (`backend/middleware/auth.js`) | No login. Backend returns 503 for token-bearing requests if `PRIVY_APP_ID`/`PRIVY_APP_SECRET` are missing (`auth.js:120-126`). |
| Pimlico | Bundler and paymaster for every gasless write (`frontend/src/utils/smartAccount.js`) | No posts, likes, follows or profile updates, except through the ethers fallback, which needs POL. |
| The Graph Studio | All feed, profile, follow and trending reads (`frontend/src/services/graphService.js`, `backend/services/graph.js`) | Empty feeds. The URL format in the code is a Studio query endpoint (`graphService.js:12-13`, `mobile/src/config/env.ts`), which The Graph intends for development. |
| Firebase Firestore | Comments, chat, likes, search, settings, presence, all Sparks money data | Most features and all money flows stop. |
| Pinata | All uploads and the image gateway (`backend/routes/ipfs.js`) | No uploads; images load only through the public `ipfs.io` fallback. |
| JigsawStack | NSFW checks (`ipfs.js:134-162`) | Image uploads refused in production unless `NSFW_FAIL_OPEN=true` (`ipfs.js:264-267, 304-313`). |
| Groq | Caption, hashtag and topic suggestions (`backend/services/groq.js`) | Suggestions are empty; ranking loses topic matching. |
| PayU | Buying Sparks and UPI payouts | No purchases or withdrawals. |
| Upstash Redis | IPFS cache, feed caches, faucet limits (`backend/services/redis.js`) | Caching off, and the faucet's per-address limit stops working because `cacheGet` returns `null` (`redis.js:27-29`, `backend/routes/faucet.js:37`). |
| External faucet | Welcome POL | No POL for POL tips. |

## 3. Two (or three) addresses per person

The identity model is described in [02-architecture-v2.md](02-architecture-v2.md#identity-one-person-several-addresses). Limits that follow from it:

- Anything keyed by address (profiles, posts, follows, Sparks balances, chats, presence, search mapping) belongs to whichever address was used. There is no table linking a person's addresses, except the backend's live derivation of the smart account from a wallet.
- POL arrives at the EOA but is spent from the smart account; the user has to move it by hand on the Wallet page (`frontend/src/pages/Wallet.jsx:256-290`).
- External-wallet users act as a smart account owned by an auto-created embedded wallet, not by their own wallet (`frontend/src/hooks/usePrivyAuth.js:49-77`, `useSmartAccount.js:20`). Their wallet address is not their Socio3 identity.
- The backend derives smart accounts only for the default SimpleAccount factory and index 0 (`backend/services/smartAccount.js:6-14, 37-44`). Any change to how clients build accounts breaks authorisation.

## 4. Off-chain Sparks next to an on-chain pitch

- The landing and info pages describe a decentralised, censorship-resistant platform (`frontend/src/pages/Home.jsx:231-233, 302`; `pages/Protocol.jsx:93`; `pages/Docs.jsx:21`).
- The only part of Socio3 that carries real money, Sparks, is a number in a Firestore document written by one backend (`backend/services/sparksService.js`, `firestore.rules:11-29`). Users cannot verify balances, and the operator can change them.
- POL tips go on chain but no longer through the contract (`frontend/src/components/TipModal.jsx:206`), so on-chain tip totals (`SocialContract.tips`, subgraph `tipsTotal`) do not reflect them.

## 5. The same fact stored in several places

| Fact | Stored in |
|---|---|
| Who liked a post | `SocialContract.hasLiked`, Firestore `likedPosts`, subgraph `Like`, and (dead code) Firestore `likes` |
| Like count | `SocialContract.likesCount`, subgraph `Post.likesCount`, count of `likedPosts` docs, `postStats.likeCount` |
| Post search index | Firestore `posts`, written by the web client and by the backend with different inputs |
| Profile/username | `ProfileContract`, IPFS JSON, subgraph `User`, Firestore `users` |
| Reports | `PostContract` reports and Firestore `reports` |

There is no reconciliation between them. Clients choose a source per screen.

## 6. Moderation is advisory

- Checks happen only in the official upload route (`backend/routes/ipfs.js:227-327`). `PostContract.createPost` accepts any string (`contracts/PostContract.sol:45-59`), and the feed shows whatever `imageUrl` the post's metadata JSON contains (`frontend/src/hooks/useFeed.js:21`).
- Only images are checked; videos and JSON pass through (`ipfs.js:263, 293`).
- After publishing, the only removal paths are the contract's report rule and the owner's `manuallyRemovePost` (`PostContract.sol:85-116`). Removal is permanent, and files may still be on IPFS.
- The report rule can be triggered by three accounts, and accounts cost nothing to create (see [05-known-issues.md](05-known-issues.md)).
- The admin page is unreachable (its hardcoded admin address has 41 hex digits, `frontend/src/pages/Admin.jsx:20`), so there is no working moderation UI.

## 7. Scaling limits written into the code

| Limit | Where |
|---|---|
| Ranked and trending feeds consider only the 150 newest posts | `backend/routes/feed.js:27, 94` |
| Comment counts for ranking come from at most 300 `postStats` docs, in document-id order | `backend/services/firestore.js:13` |
| Following feed and ranking read at most 1,000 follows | `frontend/src/services/graphService.js:148`, `backend/services/graph.js:74` |
| Sparks history: up to 30 docs per query, no ordering in the query | `backend/services/sparksService.js:570-583` |
| Top supporters computed from at most 100 tips | `sparksService.js:614-617` |
| Each feed page makes one backend IPFS request and two Firestore reads per post, then three live listeners per rendered post | `frontend/src/hooks/useFeed.js:12-48`, `hooks/useSocialInteractions.js:33-52` |
| Chat and comment listeners load whole conversations, no paging | `frontend/src/services/firebaseService.js:234-256, 567-581` |
| Contract view functions loop over every post (`getAllPosts`, `getPostsByAuthor`, `getRemovedPosts`) | `contracts/PostContract.sol:139-226` |
| Backend keeps state in memory (rate-limit counters, wallet cache, smart-account cache) and runs timers inside the web process | `backend/server.js:90-126, 191-202`, `backend/middleware/auth.js:20-21` |

The last row means the backend is designed for one instance. Running two would double the timers and split the rate limits.

## 8. Feature gaps between clients

Mobile lacks chat, POL tips, Sparks purchase, withdrawals and post settings; it logs in with Google only (see the table in [02-architecture-v2.md](02-architecture-v2.md#how-the-mobile-app-differs-from-the-web-app)). Users switching devices see different features and, for likes, different numbers.

## 9. Features that are only UI

- Governance: proposals and votes are hardcoded and change only local React state (`frontend/src/pages/Governance.jsx:18-23, 72-95`).
- Security page: a scripted "audit terminal" (`frontend/src/pages/Security.jsx:21`).
- In-app docs describe Biconomy smart accounts (`frontend/src/pages/Docs.jsx:40, 124`; `pages/Protocol.jsx:197`), but the code uses permissionless SimpleAccount with Pimlico.

## 10. No path from test to production

- No CI configuration (`.github/` does not exist).
- The backend's own defaults are test-oriented: `PAYU_MODE` defaults to `test` and simulates payouts (`backend/services/payuPayouts.js:21, 174-185`); `REQUIRE_AUTH` defaults to `false` (`backend/middleware/auth.js:27`); PayU falls back to PayU's public sandbox key and salt outside live mode (`backend/services/payu.js:3-4, 12-20`).

`TODO(owner):` record which of these flags were set in the deployed backend (`PAYU_MODE`, `REQUIRE_AUTH`, `NSFW_FAIL_OPEN`, `ENABLE_PAYU_SIMULATION`, `NODE_ENV`).
