# 06. Code quality

Measured at `b8e4965`. "Lines" means lines in tracked `.js`, `.jsx`, `.ts` and `.tsx` files (`wc -l`), including blank lines and comments. This is an honest description of the structure, meant to show V3 what to avoid; it is not a judgement on anyone.

## Size and shape

| Part | Files | Lines |
|---|---:|---:|
| `frontend/src` | 108 | 20,503 |
| `backend` (including 3 test files, 907 lines) | 23 | 4,670 |
| `mobile/src` | 107 | 14,536 |
| `contracts` | 4 `.sol` (one is the Hardhat sample `Lock.sol`) | 437 for the 3 real contracts |

Across the three apps, 19 source files have 500 or more lines and 34 have 300 or more.

### Largest files

| File | Lines | Notes |
|---|---:|---|
| `frontend/src/components/PostModal.jsx` | 1,242 | 22 `useState`, 4 `useEffect`; like, comment, SuperComment, tip, report, share, delete, navigation |
| `frontend/src/components/PostCard.jsx` | 1,114 | 16 `useState`; repeats 6 of PostModal's handlers (`handleComment`, `handleLike`, `handleProfileClick`, `handleReport`, `handleShare`, `handleTip`) |
| `frontend/src/pages/Profile.jsx` | 1,054 | 20 `useState`; changed in 42 commits, the most of any file |
| `mobile/src/app/wallet.tsx` | 928 | |
| `frontend/src/pages/Wallet.jsx` | 915 | 23 `useState`; POL balances, EOA bridge, faucet, Sparks, payments banner, history |
| `frontend/src/pages/Messages.jsx` | 767 | |
| `frontend/src/services/firebaseService.js` | 760 | likes, comments, stats, welcome gifts, chat, presence, reactions in one module |
| `mobile/src/app/(tabs)/profile.tsx` | 758 | |
| `frontend/src/pages/Home.jsx` | 735 | landing page and feed in one component |
| `backend/services/sparksService.js` | 685 | the whole Sparks ledger |

The pattern: each screen component owns its data fetching, contract calls, Firestore writes, modals and styling. There is no shared state layer beyond `Web3Context`, so the same logic is copied between screens.

## Duplication

| What | Copies |
|---|---|
| Like logic | `frontend/src/hooks/useSocialInteractions.js` and `hooks/useLikedPosts.js` (`usePostLike`), plus unused `likePost` / `unlikePost` / `isPostLiked` / `getPostLikeCount` in `services/firebaseService.js:39-160`, plus `services/likedPostsService.js`, plus mobile `likeService.ts` with different read rules |
| Post interactions | `PostCard.jsx` and `PostModal.jsx` (6 handlers with the same names) |
| Post search index | `frontend/src/services/postSearchService.js:48` and `backend/services/firestore.js:133`, both writing `posts/{id}` |
| IPFS gateway URL builders | `frontend/src/config/pinata.js:163` (`getIPFSUrl`), `backend/routes/ipfs.js:45` (`getSafeGatewayBase`), `backend/routes/ai.js:13` and `backend/backfill.js:9` (`getIPFSUrlHelper`, identical), mobile `ipfsService.ts` |
| NSFW check | `backend/routes/ipfs.js:134` and `backend/routes/ai.js:76-93`, with opposite failure rules |
| Smart account setup | `frontend/src/utils/smartAccount.js` and `mobile/src/utils/smartAccount.ts` (near line-for-line), plus the derivation rule hardcoded again in `backend/services/smartAccount.js` |
| Mobile config | `mobile/src/config/env.ts` and `mobile/src/constants/env.ts`; `mobile/src/config/contracts.ts` (45 lines) and `mobile/src/constants/contracts.ts` (266 lines) with the same addresses |
| Mobile HTTP clients | `mobile/src/services/apiClient.ts`, `mobile/src/services/api/apiClient.ts`, `mobile/src/services/api/client.ts` |
| Trending | `frontend/src/services/trendingService.js` (V1, chain-based) and `hooks/useTrending.js` + `graphService.js` (V2) |
| Contract ABIs | `frontend/src/config/contracts.js` (inline JSON), `frontend/src/config/deployedContracts.json` (stale, an older address and ABI), `mobile/src/config/contracts.ts`, `mobile/src/constants/contracts.ts`, `socio3-subgraph/abis/` |
| Sparks pack prices | `backend/config/sparksPacks.js` and `frontend/src/components/SparksModal.jsx:15-50` ("keep in sync" comment, `sparksPacks.js:4`) |

## Dead code

Frontend files that nothing imports (checked by searching every import in `frontend/src`):

| File | Lines |
|---|---:|
| `components/FaucetButton.jsx` | 101 |
| `components/GiftNotification.jsx` | 67 |
| `components/ModalDemo.jsx` | 66 |
| `components/NetworkChecker.jsx` | 69 |
| `components/SearchTest.jsx` | 87 |
| `components/TipDashboard.jsx` | 88 |
| `components/WelcomeGiftModal.jsx` | 171 |
| `hooks/useUsernames.js` | 45 |
| `hooks/useWelcomeGift.js` | 102 |
| `services/notificationService.js` | 143 |
| `utils/migrateUsers.js`, `query-graph.js`, `query-users.js` | 95 |
| `utils/testFaucet.js`, `testFeed.js`, `testLikedPosts.js`, `testPostSettings.js`, `testTips.js`, `testTrending.js` | 372 |

That is 19 files and 1,406 lines. On top of that, `services/trendingService.js` (185 lines) and `services/feedService.js` are only used by those test scripts, and the `handleTip` functions in `PostCard.jsx:123` and `PostModal.jsx:199` are never called.

Mobile: `mobile/src/services/mock/` (5 files, 508 lines) is only imported by itself; `mobile/src/app/design-system.tsx` (255 lines) is a component showcase screen.

Root: the Hardhat sample (`contracts/Lock.sol`, `test/Lock.js`, `ignition/modules/Lock.js`), eight deploy and test scripts in `scripts/`, `setup.js`, `update-contracts.js`, `test-blockchain.js`, `deployment-info.json` (describes the old Sepolia deployment), a committed emulator log (`firestore-debug.log`), and committed subgraph build output (`socio3-subgraph/build/`, `socio3-subgraph/generated/`, 16 files).

Unused web dependencies (no import anywhere in `frontend/src`): `wagmi`, `@privy-io/wagmi`, `@tanstack/react-query`, `jigsawstack`, `ox`.

## Mixed libraries and layering

- **ethers and viem side by side.** ethers v6 is used in 7 web files and viem in 6; `useContracts.js`, `TipModal.jsx` and `profileService.js` use both. Every write in `useContracts.js` has a viem smart-account branch and an ethers fallback branch with its own gas logic (`useContracts.js:47-77`), so each write exists twice.
- **No consistent layer for data access.** Components call Firestore directly (`frontend/src/pages/Admin.jsx:4-5`), call services, or call hooks that call services; pages also `fetch` the backend directly (`frontend/src/pages/Upload.jsx:50, 178`) while other calls go through `services/`. `import.meta.env.VITE_SERVER_URL` is read in 7 separate places, most with their own `localhost:3001` default.
- **Mobile adds a repositories layer** (`mobile/src/repositories/`) on top of services, but the repositories forward one-to-one to the services (for example `likeRepository.ts`), so the extra layer adds files without adding behaviour.
- **Weak typing on mobile.** TypeScript is used, but there are about 100 `any` annotations or casts in `mobile/src`, including the smart account client.

## Swallowed errors

A large share of failures are logged and ignored:
- On-chain likes and unlikes: `.catch(err => console.warn(...))` (`useSocialInteractions.js:77, 87`; `useLikedPosts.js:102, 111`).
- Post settings, search indexing and AI enrichment after a post: wrapped in one `try` whose `catch` only logs (`Upload.jsx:164-191`).
- Firestore user mapping after a profile save: logged and ignored (`EditProfileModal.jsx:261-267`).
- Backend: `getUserSparks`, `getAllPostStats`, `getUserInterests`, `getUserSparksTransactions`, `getTopSupporters` and all Groq calls return empty values on error (`backend/services/sparksService.js:42-51, 600-603`; `services/firestore.js:26-29, 52-55`; `services/groq.js`).
- AI enrichment runs after the HTTP response with errors only logged (`backend/routes/ai.js:60, 140-142`).

The web app has 269 `catch` occurrences, 182 `console.log` calls and 266 `console.warn` / `console.error` calls; the backend 55 and 81; mobile 22 and 83. Leftover debug output includes the "Socio3 V2 Auth Diagnostics" block that prints the user's wallets on every auth change (`frontend/src/context/Web3Context.jsx:25-38`) and `alert()` calls for errors (6 in the web app).

## Tests

| Part | Tests |
|---|---|
| Contracts | `test/Socio3.js`: 10 tests for basic post, follow, like and tip behaviour. No tests for `ProfileContract`, reporting or auto-removal. Plus the Hardhat sample `test/Lock.js`. |
| Backend | `backend/tests/securityVerification.test.js` (auth, pricing, PayU hashes, redirects; 19 cases), `ipfsUpload.test.js`, `payments.emulator.test.js` (needs the Firestore emulator). All added in November and December 2026. |
| Web app | None. The `utils/test*.js` files are manual console scripts, not tests. |
| Mobile app | None. |
| CI | None (no `.github/` folder). |

## Commit hygiene

- 76 of 276 commits touch exactly one file, and many messages are generic and repeated (19 of 27 commits on 30 May 2026 mention "ERC-4337 smart account"), so the log cannot be used to understand changes. See [01-history.md](01-history.md#where-the-history-shows-churn).
- Messages often describe more than the diff does ("initialize frontend project…" for a 2-file change).
- Generated output and dependency churn are committed ("install and update project dependencies in node_modules", subgraph `build/`).

## Docs drift

At `b8e4965` the repo root holds 17 Markdown files (about 8,200 lines) plus two PDFs and two architecture PNGs. Several disagree with the code:

| Doc says | Code says |
|---|---|
| `README.md:133-135, 696-698` list Post/Social/Profile contract addresses as the Amoy deployment | Those are the Sepolia addresses from `deployment-info.json`; the Amoy ones are in `deployment-addresses.json` and `frontend/src/config/contracts.js:7-9` |
| `README.md:532` configures `ALLOWED_ORIGINS` | The backend reads `FRONTEND_ORIGIN` (`backend/server.js:40`) |
| Planning docs and `.env.example` comments say the backend runs on Railway | `backend/server.js:83` says Render behind Cloudflare; the mobile default is `backend.socio3.app` |
| In-app Docs and Protocol pages: "Biconomy Smart Account" (`frontend/src/pages/Docs.jsx:40, 124`; `Protocol.jsx:197`) | permissionless `toSimpleSmartAccount` with Pimlico (`frontend/src/utils/smartAccount.js`) |
| Security page: offending media "is instantly dropped" | Only images on the official upload path are checked (see [05-known-issues.md](05-known-issues.md)) |
| `frontend/.env.example` lists the web env vars | It omits `VITE_PRIVY_APP_ID` and `VITE_PIMLICO_API_KEY`, which the app needs (`frontend/src/main.jsx:17`, `utils/smartAccount.js:17`) |
| Upload page: "up to 10MB" (`Upload.jsx:323`) | Backend limit is 15 MB (`backend/routes/ipfs.js:20`) |
| `STATE_MACHINES.md` | Accurate when written, but several findings changed the same day (see [05-known-issues.md](05-known-issues.md#part-b-status-of-the-state_machinesmd-findings)) |

Some planning docs were written as instructions for AI coding tools (`Socio3V2.md` opens "Context file for antigravity"), and they mix plans, code listings and rules in one long file (2,021 lines). They read like facts but describe intended code, which later drifted.
