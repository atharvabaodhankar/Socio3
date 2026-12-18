# 05. Known issues

Checked against `b8e4965` (17 December 2026). Nothing here was run against a live deployment; issues are found by reading the code, the Firestore rules and git history. Some issues depend on backend environment flags; those are marked **Conditional** with the condition stated.

Severity:
- **Critical**: lets someone take real money or all users' data with little effort.
- **High**: breaks a core promise (money, privacy, moderation) or corrupts data for many users.
- **Medium**: wrong behaviour users will hit, or a security weakness with limited reach.
- **Low**: minor, cosmetic, or only in dead code.

Part A lists issues verified by reading the code. Part B re-checks every finding in `STATE_MACHINES.md`. Part C lists suspected issues that need a live check.

## Part A. Verified by reading the code

### Money and Sparks

**A1. Critical (Conditional: `PAYU_MODE=live`). Buying and withdrawing Sparks is a loop that pays out more than it takes in.**
- Packs sell Sparks for ₹0.49 (starter: 100 for ₹49) down to ₹0.25 (patron: 3,500 + 500 bonus for ₹999) (`backend/config/sparksPacks.js:6-11`).
- Withdrawals pay ₹0.50 per Spark (`backend/services/sparksService.js:406`), and any balance can be withdrawn, not only Sparks earned from tips (`sparksService.js:412-419` checks only `balance`).
- So 4,000 Sparks bought for ₹999 can be withdrawn for ₹2,000, before PayU fees. Nothing in the code limits how often.

**A2. Critical (Conditional: `REQUIRE_AUTH` not set to `true`, which is the default). Sparks write routes accept requests with no login token and act as whatever address the body names.**
- `requireAuth` lets tokenless requests through unless `REQUIRE_AUTH=true` (`backend/middleware/auth.js:27, 103-114`); the address check only runs when a token is present (`auth.js:134-155`).
- `/api/sparks/claim-welcome`, `/tip` and `/withdraw` use `requireAuth` (`backend/routes/sparks.js:87, 117, 167`) and take `userAddress` / `fromAddress` from the body.
- Effect: anyone can spend or withdraw anyone's Sparks to their own UPI ID, and claim the 50-Spark welcome bonus for any number of made-up addresses, then tip them to one address and withdraw. With live payouts this is a direct cash drain, limited only by the rate limiter (40 writes per 5 minutes per IP, `backend/server.js:104-113`).
- The code comment calls this a "migration window for older clients" (`backend/middleware/auth.js:13-15`); `backend/.env.example` says to set it to true "once web + mobile send tokens". Both clients send tokens now.

**A3. High. The welcome bonus is per address, not per person.**
`claimWelcomeSparks` marks `welcomeClaimed` on the address document (`sparksService.js:227-270`). With a valid token, the backend accepts both the user's EOA and their derived smart account (`auth.js:91-97`), so one person can claim twice, and each new Privy email login adds more. Combined with A1/A2 the bonus is convertible to cash (100 Sparks = ₹50).

**A4. High. Withdrawals can get stuck in `processing` or `pending_review` forever.**
`requestWithdrawalToUpi` writes `processing` (PayU accepted but not confirmed) or `pending_review` (outcome unknown) and returns (`sparksService.js:458-489, 527-549`). No code reads these states again: there is no payout webhook, status poll or admin tool (searching the backend for `pending_review` finds only the writer). Sparks stay deducted; the user sees "Processing" indefinitely (`frontend/src/pages/Wallet.jsx:373-375`).

**A5. Medium (Conditional: `PAYU_MODE` not `live`, the default). Payouts are simulated but Sparks are really deducted.**
Outside live mode, `executePayuPayout` returns `success: true, status: 'completed'` with a generated `UTR_TEST_…` reference (`backend/services/payuPayouts.js:21, 174-185`). The ledger records a completed UPI payout that never happened.

**A6. Medium (Conditional: `PAYU_MERCHANT_KEY` / `PAYU_MERCHANT_SALT` unset and `PAYU_MODE` not `live`). Anyone can forge a successful payment.**
The backend falls back to PayU's public sandbox key and salt (`backend/services/payu.js:3-4, 16-19`). Anyone can create an intent (`/api/payu/initiate` has no auth, `backend/routes/payu.js:90`) and post a callback signed with the public salt; `settlePaymentIntent` will credit it. Live mode refuses these credentials (`payu.js:16-18`).

**A7. Medium. A SuperComment's Sparks amount is whatever the client writes.**
SuperComments are Firestore comments with a `sparksTip` field (`frontend/src/components/PostModal.jsx:183-186`); `addComment` spreads any `extraData` into the document (`frontend/src/services/firebaseService.js:172-179`) and `comments` is world-writable (`firestore.rules:37-39`). Anyone can post a "1,000 Sparks" SuperComment without paying, and it sorts to the top (`PostModal.jsx:88-89`). Also, if the Sparks tip succeeds and the comment write then fails, the tip is not undone (`PostModal.jsx:167-186`).

**A8. Low. Sparks history and leaderboards read an arbitrary subset.**
`getUserSparksTransactions` runs three queries with `.limit(30)` and no `orderBy` (`sparksService.js:570-583`), so Firestore returns the first 30 by document id, not the newest. `getTopSupporters` uses `.limit(100)` the same way (`:614-617`). Long-time users see incomplete history and leaderboards.

**A9. Low. A failed balance read looks like a zero balance.**
`getUserSparks` catches every error and returns `balance: 0` with HTTP 200 (`sparksService.js:42-51`), so the client cannot tell "empty" from "unavailable".

### Data access and privacy

**A10. High. Every social collection in Firestore is world-readable and world-writable.**
`firestore.rules:33-107` allow `read, write: if true` for `likes`, `comments`, `postStats`, `chats` and `messages`, `messageReadStatus`, `users`, `tips`, `welcomeGifts`, `savedPosts`, `likedPosts`, `notifications`, `reports`, `removals`, `postSettings`, `userInterests`, `posts`, `postMetadata`. The Firebase web config is public by design, so anyone can use the SDK or REST API directly. Concrete effects:
- Private chats are readable by anyone who knows or lists chat ids (ids are `addressA_addressB`, `frontend/src/services/firebaseService.js:503-505`).
- Anyone can edit or delete anyone's comments and messages, forge tip history (`tips`, shown on the Wallet page through `frontend/src/services/walletService.js:7`), forge "Received Sparks Tip" notifications, turn off comments on other people's posts (`postSettings`), change search results (`posts`, `users`), and change AI metadata that feeds ranking (`postMetadata`, `userInterests`).

**A11. Medium. Sparks balances and ledgers are public.**
`users_sparks` is `allow read: if true` (`firestore.rules:11-14`), and `GET /api/sparks/transactions/:address` has no auth (`backend/routes/sparks.js:49-62`). Anyone can read anyone's balance, earnings, tips with their messages, and withdrawal amounts (UPI IDs are masked, `sparksService.js:8-11`).

**A12. Medium. AI and feed endpoints have no auth and trust the request body.**
- `POST /api/ai/suggest` calls Groq for anyone (`backend/routes/ai.js:28`): free use of the project's paid keys.
- `POST /api/ai/enrich-post` takes `postId`, `caption`, `imageHash` and `authorAddress` from the body and overwrites `postMetadata` and the `posts` search index for that id (`ai.js:52-144`, `backend/services/firestore.js:80-104, 133-183`).
- `POST /api/feed/interaction` writes interest scores for any `userAddress` (`backend/routes/feed.js:201-295`).
- Error responses include internal messages (`details: error.message`, `feed.js:63, 193, 293`).

**A13. Medium. The faucet can be drained with fresh addresses.**
`POST /api/faucet` has no auth and limits only per address per 24 hours (`backend/routes/faucet.js:21-44`). Addresses are free. If Redis is not configured, `cacheGet` returns `null` and there is no per-address limit at all (`backend/services/redis.js:27-29`).

### Secrets

**A14. High (the repo is going public). API keys and a password are committed in plain text.** Values are not repeated here.
- An Alchemy Amoy RPC key: `hardhat.config.js:21`, `frontend/src/config/contracts.js:23`, `mobile/src/config/env.ts:14`, `mobile/src/constants/env.ts:20`, `mobile/eas.json:24, 38`.
- A Pimlico API key (controls who can spend the gas sponsorship): `mobile/src/config/env.ts:20`, `mobile/eas.json:28, 42`. The web app also ships it to every visitor as `VITE_PIMLICO_API_KEY`.
- A Pinata gateway token: `mobile/src/config/env.ts:25`. The web app ships it as `VITE_PINATA_GATEWAY_TOKEN`, and also **writes it permanently into every post's metadata on IPFS**, because the stored `imageUrl` is built with `?pinataGatewayToken=` (`frontend/src/config/pinata.js:79, 163-179`). Rotating the token is the only fix for posts already pinned.
- The old faucet master password appears in root planning docs (`Socio3V2.md:604`, `SOCIO3_BACKEND_SERVER.md:48, 751, 782`) and in git history.
- PayU's public sandbox key and salt are hardcoded as fallbacks (`backend/services/payu.js:3-4`). These are PayU's published test values, not a private secret, but see A6.
- Firebase web config and Privy app/client ids are hardcoded in `mobile/src/config/env.ts`; these are public by design.

`TODO(owner):` confirm the Alchemy key, Pimlico key, Pinata gateway token, faucet password and any PayU, Groq, JigsawStack, Upstash, Privy and Firebase service-account credentials used in production have been rotated or revoked before the repo goes public. Deleting files does not remove them from git history.

### Identity and correctness

**A15. Medium. The user's address changes during login, and actions taken early are saved under the wrong identity.**
See Part B, finding 4, for details and line numbers. Mobile adds a fallback where `account` becomes the Privy user id (a non-address string) if no wallet is ready (`mobile/src/context/AuthContext.tsx:73-77, 101-102`); `isAuthenticated` is then true.

**A16. Medium. New post ids are guessed, not read from the transaction.**
After `createPost`, the web app reads `postCount()` and uses it as the id (`frontend/src/hooks/useContracts.js:99-108`); so does mobile (`mobile/src/services/postService.ts:100-104`). If someone else posts in between, post settings, the search index and AI enrichment are attached to the wrong post. On mobile, if the read fails `getPostCount` returns 0 (`postService.ts:136-147`), so enrichment runs for post `"0"`. On web, if the ethers contract is not initialised, the id is `null` and settings, search indexing and enrichment are silently skipped (`frontend/src/pages/Upload.jsx:165-188`).

**A17. Medium. Like counts are inconsistent, and the like error handler is wrong.**
See Part B, finding 6. Additionally: the web count is set from two places that race, the count of `likedPosts` docs (`frontend/src/hooks/useSocialInteractions.js:58-63`) and `postStats.likeCount` from a live listener (`:43-46`); nothing in the current code writes `postStats.likeCount` (the only writers, `firebaseService.js:39-116`, are never imported), so logged-out visitors see 0 or a stale number. Mobile reads the count from the contract (`mobile/src/services/likeService.ts:69-86`). The same post shows different counts on web and mobile.

**A18. Low. The subgraph ignores some contract events.**
`subgraph.yaml` has no handler for `PostReported` or `UsernameChanged`, so `Post.reportCount` is always 0 (`socio3-subgraph/src/mapping.ts:90`) and username changes made with `updateUsername` never reach the subgraph `User.username` that feeds and search use.

**A19. Low. The admin page cannot be opened.**
`isAdmin` compares the account to a hardcoded string with 41 hex digits (`frontend/src/pages/Admin.jsx:20`), which no address can equal. It would also be a client-side-only check.

**A20. Low. Contract details.**
- `PostContract.getPostsPaginated` returns an array of `_limit` entries with empty slots for removed posts or a short last page (`contracts/PostContract.sol:162-177`); unused by the apps.
- `SocialContract.likePost` and `tipPost` do not check that the post exists (`contracts/SocialContract.sol:51, 74`).
- `ProfileContract` usernames are case-sensitive, so "Alice" and "alice" can both be registered (`contracts/ProfileContract.sol:12-13, 24-28`).
- `reportToLikeRatio` and `SocialContract.shouldRemovePost` are never used by the removal rule (`PostContract.sol:29`, `SocialContract.sol:109-120`).

## Part B. Status of the `STATE_MACHINES.md` findings

`STATE_MACHINES.md` was written at commit `9e99f37` (16 December 2026). Commit `7fb3468`, merged the same day, changed much of the payment code. Line numbers below are for `b8e4965`.

| # | Finding | Status now | Evidence |
|---|---|---|---|
| 1 | Sparks withdrawal: failed payout recorded as completed with a made-up UTR | **Partly fixed** | Deduction and a `processing` record are now one transaction (`sparksService.js:412-439`); definite failures refund (`:492-523`); unknown outcomes are held as `pending_review` (`:458-489`); live mode no longer falls through to the sandbox. Still open: nothing ever resolves `processing` / `pending_review` (A4), and non-live mode still fakes completed payouts (A5). |
| 2 | Buying Sparks: paid but not credited, double credit, unchecked price | **Mostly fixed** | Intent saved at `/initiate` with server prices (`routes/payu.js:90-181`, `config/sparksPacks.js`); one-transaction, idempotent settlement (`sparksService.js:136-221`); webhook (`payu.js:265-284`) and reconciliation job (`services/payuReconcile.js`, started at `server.js:200-202`); unverified test-mode success removed (`payu.js:208-219`); simulator off in production and unless `ENABLE_PAYU_SIMULATION=true` (`payu.js:299-308`). Still open: the result banner is driven by the URL (`?payment=success`, `frontend/src/pages/Wallet.jsx:105-145`) and reappears on refresh; `amount_mismatch` has no tooling; sandbox-credential forgery outside live mode (A6). |
| 3 | Sparks balances: no transactions, double spend, double welcome claim | **Fixed for races; one gap left** | Every balance change runs in `db.runTransaction` (`sparksService.js:78, 141, 236, 308, 412`). Remaining: the welcome claim is per address, so one person can claim more than once (A3). |
| 4 | Login identity changes 2–3 times | **Open** | `account = smartAccountAddress \|\| userAddress` unchanged (`Web3Context.jsx:76`). Profile save falls back to the plain signer (`EditProfileModal.jsx:254`). Welcome claim uses the current `account` (`Wallet.jsx:191`). Smart-account failure is only logged (`useSmartAccount.js:62`). Correction to the original: external-wallet users do get a smart account when the auto-created embedded wallet succeeds (`usePrivyAuth.js:49-77`), but it is owned by that new embedded wallet, not their own. |
| 5 | Upload safety check: stale results, failed check counts as safe | **Mostly fixed** | Results for an old file are ignored (`Upload.jsx:68-102`); removing a file invalidates its check (`:344`); the backend refuses uploads when moderation cannot run (`backend/routes/ipfs.js:304-313`) unless `NSFW_FAIL_OPEN=true`. Still open: videos and JSON are not checked (`ipfs.js:263, 293`); the feed trusts any `imageUrl` in post metadata (`frontend/src/hooks/useFeed.js:21`), so a hand-made post can show an unmoderated image; the contract accepts any hash. |
| 6 | Like: two sources of truth; error "undo" flips the wrong way | **Open** | Chain errors swallowed (`useSocialInteractions.js:77, 87`); `setIsLiked(!isLiked)` on error (`:97`) still flips the wrong way since state is only set after success. Same pattern duplicated in `hooks/useLikedPosts.js:93-126`. See A17. |
| 7 | Profile setup half-saved on partial failure | **Open** | Steps still run in sequence with no rollback (`EditProfileModal.jsx:218-300`); separate flags (`:21-23, 45-47`). |
| 8 | Tipping: buying Sparks mid-tip loses the tip; shared loading flag | **Open** | Purchase leaves the page by form-posting to PayU (`SparksModal.jsx:88-102`); no pending tip is saved. `PostCard.jsx:82-84` still shares `isLoading` / `successType`. The tip half of that shared state is now only used by the dead `handleTip` (`PostCard.jsx:123`). |
| 9 | Post removal by 10 free accounts | **Open, and worse than stated** | The original read the 10-report threshold (`PostContract.sol:28`), but `_checkAutoRemoval` also removes any post at 3 reports regardless of likes (`PostContract.sol:94-100`). Three free, gas-sponsored accounts can permanently remove any post. |
| 10 | AI enrichment: no saved status; moderation failure treated as safe | **Open** | No status written (`backend/routes/ai.js:52-144`); Jigsaw failure returns `{ safe: true }` (`ai.js:91`); endpoint unauthenticated (A12). |
| 11 | Payout status display shows statuses the backend never produces | **Partly resolved** | The backend now writes `processing`, `pending_review`, `failed` and `refunded`, which the Wallet pill handles except `refunded` (shown as the raw word) (`Wallet.jsx:366-377`). Because nothing resolves `processing` (A4), "Processing" is effectively a final state. |

The three "facts that affect every flow" in `STATE_MACHINES.md`:
- *Firestore is fully open*: **partly fixed.** Money collections are backend-only (`firestore.rules:11-29`); social collections are still open (A10).
- *The Sparks API trusts the address it is sent*: **fixed only for requests that carry a token.** Tokenless requests still pass unless `REQUIRE_AUTH=true` (A2). The web app sends tokens since `7fb3468` (`frontend/src/services/authToken.js`).
- *The JigsawStack key is revoked*: **cannot be verified from the repo.** `TODO(owner):` confirm.

## Part C. Suspected, not confirmed

These need a live check; do not treat them as facts.

1. **Subgraph hashtags are probably never written.** `handlePostMetadata` runs as an IPFS file data source and loads and saves the chain-created `Post` entity (`socio3-subgraph/src/mapping.ts:217-249`). The Graph's documentation says file data source handlers cannot access or update entities created by chain handlers, so `post` would load as `null` and the handler returns. If so, `Post.hashtags` stays `[]`, and the backend's hashtag-based interest scoring (`backend/routes/feed.js:146-149, 266-272`) has no effect. Check by querying `posts { hashtags }` on the deployed subgraph.
2. **`SocialContract.tipPost` probably reverts when the recipient is a deployed smart account.** It pays with `payable(_recipient).transfer(msg.value)` (`SocialContract.sol:82`), which forwards only 2,300 gas; a SimpleAccount is a proxy whose `receive` path needs more than that after EIP-2929. The code comment about the external faucet failing on smart accounts (`EditProfileModal.jsx:271-275`) describes the same class of problem. The UI no longer calls `tipPost`, so this matters only if V3 reuses the contract.
3. **Whether production ever ran with `PAYU_MODE=live`, `REQUIRE_AUTH=true` or `NSFW_FAIL_OPEN=true`.** A1, A2, A5 and A6 depend on it. `TODO(owner):`
4. **Presence and chats under the wrong address.** `usePresence(account)` re-runs when `account` changes during login (`frontend/src/App.jsx:31`, `hooks/usePresence.js`), and chats are keyed by `account`, so a user's earlier chats may be under their EOA. Not reproduced.
