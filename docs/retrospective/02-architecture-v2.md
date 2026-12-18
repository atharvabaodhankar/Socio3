# 02. How V2 actually works

This describes the code at `b8e4965`. It is written from the source, not from the older architecture docs, which disagree with the code in several places (see [06-code-quality.md](06-code-quality.md#docs-drift)).

## Components

```mermaid
flowchart LR
  subgraph Clients
    W[Web app<br/>React 19 + Vite<br/>frontend/]
    M[Mobile app<br/>Expo + React Native<br/>mobile/]
  end

  subgraph Third-party services
    P[Privy<br/>login + embedded wallets]
    PM[Pimlico<br/>bundler + paymaster]
    G[The Graph<br/>Subgraph Studio endpoint]
    FS[(Firebase Firestore)]
    PI[Pinata<br/>IPFS pinning + gateway]
    J[JigsawStack<br/>NSFW check]
    GQ[Groq<br/>AI captions/tags]
    PU[PayU<br/>payments + payouts]
    R[(Upstash Redis)]
    F[External POL faucet]
  end

  subgraph Polygon Amoy testnet
    C[PostContract<br/>SocialContract<br/>ProfileContract]
    EP[EntryPoint v0.6 +<br/>SimpleAccount factory]
  end

  B[Express backend<br/>backend/]

  W & M --> P
  W & M -- UserOperations --> PM --> EP --> C
  W & M -- GraphQL reads --> G
  C -- events --> G
  W -- direct reads/writes --> FS
  M -- REST reads/writes --> FS
  W & M -- REST --> B
  B --> FS & R & PI & J & GQ & PU & F & G
  B -- derive smart account --> EP
  W & M -- images --> PI
```

| Part | Where | What it does |
|---|---|---|
| Contracts | `contracts/PostContract.sol`, `SocialContract.sol`, `ProfileContract.sol` | Posts (an IPFS hash per post), reports and auto-removal; follows, likes, POL tips; profiles (an IPFS hash) and unique usernames. Deployed on Amoy at the addresses in `deployment-addresses.json`. |
| Subgraph | `socio3-subgraph/` | Indexes contract events into `Post`, `User`, `Follow`, `Like`, `Tip`. Tries to pull hashtags from post metadata on IPFS (`src/mapping.ts:217`). |
| Web app | `frontend/` | All user features, including chat, Sparks purchase and withdrawal, and static pages. |
| Mobile app | `mobile/` | Feed, explore, search, profile, upload, likes, follows, comments, Sparks balance, welcome claim and Sparks tips. No chat, no Sparks purchase, no withdrawal (`mobile/src/services/sparksService.ts:299-303`). |
| Backend | `backend/server.js` | Routes under `/api/ipfs`, `/api/faucet`, `/api/feed`, `/api/ai`, `/api/payu`, `/api/sparks`, plus two timers: trending feed pre-cache every 15 minutes and PayU reconciliation every 10 minutes (`server.js:192-202`). |

Hosting: the web app has Vercel config (`vercel.json`). The backend's own comments say Railway (`backend/server.js:4`, `:134`) and also "Render sits behind Cloudflare" (`server.js:83`). The mobile app points at `https://backend.socio3.app` by default (`mobile/src/config/env.ts`). `TODO(owner):` state where the backend really ran in production.

## Where data lives

| Data | Stored in | Written by | Read by |
|---|---|---|---|
| Post (author, IPFS hash, time, removed flag) | `PostContract` | Client via smart account | Subgraph |
| Post content (caption, image URL) | IPFS JSON pinned on Pinata | Client, uploaded through `POST /api/ipfs/upload` | Backend IPFS cache, then clients |
| Images | IPFS on Pinata | Same upload route | Pinata gateway URL in the client |
| Profile (display name, bio, images) | IPFS JSON; hash and username in `ProfileContract` | Client | Subgraph, contract reads, IPFS |
| Follows | `SocialContract` | Client via smart account | Subgraph |
| Likes | `SocialContract` **and** Firestore `likedPosts` (also a dead `likes` collection and `postStats.likeCount`) | Client | Web: Firestore. Mobile: chain first. |
| Reports | `PostContract` (and Firestore `reports`) | Client | Contract for the removal rule |
| Comments, SuperComments | Firestore `comments`, counts in `postStats` | Client | Client |
| Chat | Firestore `chats/{a_b}/messages`, `messageReadStatus` | Web client | Web client |
| Presence | Firestore `users/{address}` (`isOnline`, `lastSeen`) | Web client every 60 s | Web client |
| User search index | Firestore `users` | Web client (`userMappingService.js`) | Search |
| Post search index | Firestore `posts` | Web client (`postSearchService.js`) **and** backend (`services/firestore.js:133`) | Search |
| Post settings (comments on, like count shown) | Firestore `postSettings` | Web client | Web client |
| POL tip history ("tip inbox") | Firestore `tips` | Web client after the transfer | Wallet page, notifications |
| AI metadata (topics, hashtags, alt text, safe flag) | Firestore `postMetadata` and Redis `metadata:{id}` | Backend | Backend ranking |
| Interest profiles | Firestore `userInterests` | Backend | Backend ranking |
| Sparks balances | Firestore `users_sparks` | Backend only | Backend API, web `onSnapshot` |
| Sparks ledger, withdrawals, payment intents | Firestore `spark_transactions`, `spark_withdrawals`, `payment_intents` | Backend only | Backend only |
| Tip notifications for Sparks | Firestore `notifications` | Backend | Web |
| Feed caches, IPFS metadata cache, faucet limits | Upstash Redis | Backend | Backend |

Firestore access rules are in `firestore.rules`. The four money collections are backend-only (`users_sparks` is readable by anyone, `firestore.rules:11-29`). Every social collection above is `allow read, write: if true` (`firestore.rules:33-107`). Firestore is used without Firebase Authentication, so the rules cannot tell users apart.

## Identity: one person, several addresses

This is the core of the V2 design and the source of many bugs.

```
Login (Privy: Google, email or external wallet)
  │
  ├─ external wallet (e.g. MetaMask)        address A   (only if they logged in with one)
  ├─ Privy embedded wallet (an EOA)         address B   created automatically if missing
  └─ ERC-4337 SimpleAccount owned by B      address C   derived from B, deployed on first write
```

- Web: `account = smartAccountAddress || userAddress` (`frontend/src/context/Web3Context.jsx:76`). `userAddress` prefers the embedded wallet (`frontend/src/hooks/usePrivyAuth.js:20-25`). So during login `account` can be A, then B, then C.
- `usePrivyAuth` creates an embedded wallet for any logged-in user who lacks one, including external-wallet users (`usePrivyAuth.js:49-77`). The smart account is only ever built from the embedded wallet (`useSmartAccount.js:20`). An external-wallet user therefore ends up acting as C, an address unrelated to their wallet A.
- Mobile: `account = smartAccountAddress || embedded wallet address`, and if neither exists, the Privy user id string (`mobile/src/context/AuthContext.tsx:73-77, 102`).
- Backend: a request may act as any of the user's linked wallets or the SimpleAccount derived from each of them through the factory's `getAddress(owner, 0)` (`backend/middleware/auth.js:91-97`, `backend/services/smartAccount.js`). If the client sends no address, it falls back to the first linked wallet (`backend/routes/sparks.js:93-95, 129-131, 176-178`), which is an EOA, not the smart account the app shows.
- POL from the faucet goes to the EOA (B), because the external faucet's transfer reverts on a deployed smart account (comment in `EditProfileModal.jsx:271-276`). The Wallet page has a button to move POL from B to C (`frontend/src/pages/Wallet.jsx:256-290`).

## Main flows

### Login

1. `PrivyProvider` with login methods Google, email and wallet, embedded wallets created for users without wallets (`frontend/src/main.jsx:16-31`).
2. `usePrivyAuth` picks the address and creates an embedded wallet if needed.
3. `useSmartAccount` wraps the embedded wallet's provider as a viem account and calls `initSmartAccount` (`frontend/src/utils/smartAccount.js`): `toSimpleSmartAccount` with EntryPoint v0.6, a Pimlico client used as both bundler and paymaster. The Pimlico API key comes from `VITE_PIMLICO_API_KEY`, so it is in the public bundle.
4. `Web3Context` also builds an ethers `BrowserProvider` and signer from the embedded wallet "for V1 compat" (`Web3Context.jsx:40-67`), used for reads, plain POL transfers and as the fallback writer.
5. The backend gets a Privy access token on calls that use `authHeaders()` (`frontend/src/services/authToken.js`). Only the Sparks write calls and uploads send it.

There is no single "ready" state; each page checks `isConnected`, `account` and `smartAccountClient` itself.

### Profile creation

`frontend/src/components/EditProfileModal.jsx:218-300` and `frontend/src/services/profileService.js:42`.

```
pick images ─► upload each through /api/ipfs/upload (login token, NSFW check)
          ─► upload profile JSON through /api/ipfs/upload
          ─► hasProfile? ─► updateProfile(hash) : createProfile(hash, username)   (smart account, gasless)
          ─► if username changed: updateUsername
          ─► Firestore users/{account} search mapping
          ─► new profile only: POST /api/faucet to the EOA (B), welcomeGifts record
```

If the smart account is not ready, `saveUserProfile` is given the ethers signer instead (`EditProfileModal.jsx:254`), so the profile is written as the EOA and needs POL for gas. Each step can fail after the previous ones succeeded; nothing rolls back.

### Post upload, moderation and AI enrichment

`frontend/src/pages/Upload.jsx`, `frontend/src/config/pinata.js`, `backend/routes/ipfs.js`, `backend/routes/ai.js`.

```mermaid
sequenceDiagram
  participant U as Web client
  participant B as Backend
  participant P as Pinata
  participant J as JigsawStack
  participant C as PostContract
  participant G as Groq
  U->>U: user picks file (compressed in browser)
  U->>B: POST /api/ipfs/upload (Bearer token)
  B->>P: pin file
  B->>J: NSFW check (images only)
  alt flagged or check failed
    B->>P: unpin
    B-->>U: 422 or 503
  else safe
    B-->>U: image CID
    U->>B: POST /api/ai/suggest (no auth)
    B->>G: captions/hashtags
  end
  U->>B: POST /api/ipfs/upload (metadata JSON: caption, image URL)
  U->>C: createPost(metadataCID) via smart account (gasless)
  U->>C: read postCount() and use it as the new post id
  U->>U: Firestore postSettings + posts search index
  U->>B: POST /api/ai/enrich-post (no auth), returns 202
  B->>J: NSFW check again (failure counts as safe)
  B->>G: topics, hashtags, alt text
  B->>B: Firestore postMetadata + posts index, Redis metadata:{id}
```

Points to note:
- The image is pinned as soon as it is selected, before the user decides to post (`Upload.jsx:83-106`).
- Moderation runs in the upload route. Nothing on chain or in the read path checks it.
- The new post id is `postCount()` read after the transaction (`frontend/src/hooks/useContracts.js:103`; mobile `mobile/src/services/postService.ts:102`), not the id from the `PostCreated` event, so a concurrent post can give the wrong id.
- The subgraph also starts an IPFS file data source to extract hashtags (`socio3-subgraph/src/mapping.ts:95-98`).

### Feed read path

Web (`frontend/src/hooks/useFeed.js`, `services/graphService.js`):

```
GraphQL: 20 newest non-removed posts ─┐
GraphQL: follows (first 1000) → posts by those authors ─┤
                                                        ├─► for each post: GET /api/ipfs/:hash (Redis → Pinata/ipfs.io)
                                                        │     fallback: fetch the gateway directly from the browser
                                                        ├─► for each post: Firestore postStats doc
                                                        └─► for each post: Firestore postSettings doc
PostCard (per post): onSnapshot comments, onSnapshot postStats, query likedPosts for status and count
```

The web app does not call the backend's ranked or trending feeds. Only the mobile app does: `GET /api/feed/ranked?userAddress=` and `GET /api/feed/trending` (`mobile/src/services/feedService.ts:23, 48`). The backend ranks the 150 newest posts from the subgraph (`backend/routes/feed.js:27, 94`) using engagement (likes and tips from the subgraph, comments from up to 300 `postStats` docs), follows, interest scores and recency, and caches the result in Redis (trending 15 minutes, ranked 2 minutes per user).

### Like and follow

- Web like (`frontend/src/hooks/useSocialInteractions.js:69-111`): writes a Firestore `likedPosts` doc and calls `likePost` on chain in parallel; chain failures are only logged. Then `POST /api/feed/interaction`. The displayed count comes from Firestore (see [05-known-issues.md](05-known-issues.md)). A second like hook with the same logic exists in `hooks/useLikedPosts.js:93-126`.
- Mobile like (`mobile/src/services/likeService.ts`): on-chain first, then Firestore `likedPosts` through the Firestore REST API, then the interaction log. Status and count are read from the contract, with Firestore as fallback.
- Follow (`frontend/src/hooks/useFollow.js`): `followUser` / `unfollowUser` on chain via the smart account, local state set on success, status read back from the subgraph. Until the subgraph indexes the event, a reload can show the old state.

### POL tip

`frontend/src/components/TipModal.jsx:191-260`: a plain value transfer from the smart account to the creator (`smartAccountClient.sendTransaction`, `:206`), or from the ethers signer if there is no smart account (`:215`). Then a Firestore `tips` record for the creator's inbox. `SocialContract.tipPost` is no longer used by the UI (only by the dead `handleTip` handlers), so tips made this way do not appear in the subgraph's `tipsTotal`, which the backend ranking uses. The mobile app has no POL tips.

### Sparks: purchase, tip, withdrawal

```mermaid
stateDiagram-v2
  [*] --> initiated: POST /api/payu/initiate (server price, intent saved)
  initiated --> credited: verified success, amount matches (callback, webhook or reconcile)
  initiated --> failed: verified failure
  initiated --> amount_mismatch: paid amount differs
  initiated --> abandoned: PayU has no record after 1 day
```

- **Purchase** (`frontend/src/components/SparksModal.jsx:62-107`, `backend/routes/payu.js`): the client picks a pack; the backend takes the price from `backend/config/sparksPacks.js`, saves a `payment_intents` doc and returns signed PayU form fields; the browser posts the form to PayU. PayU redirects the browser to `/api/payu/callback`, which checks PayU's reverse hash and calls `settlePaymentIntent` (one Firestore transaction that credits once, `backend/services/sparksService.js:136-221`), then redirects to `/wallet?payment=…`. A PayU webhook (`payu.js:265`) and a reconciliation job (`backend/services/payuReconcile.js`) settle intents whose redirect never arrived, by asking PayU's `verify_payment` API.
- **Welcome claim**: `POST /api/sparks/claim-welcome` gives 50 Sparks once per address (`sparksService.js:227-270`).
- **Tip**: `POST /api/sparks/tip` moves Sparks between two `users_sparks` docs and writes a ledger entry and a notification in one transaction (`sparksService.js:276-379`). Optional SuperComment: the web client then writes a comment with a `sparksTip` field.
- **Withdrawal** (`sparksService.js:386-560`, `backend/services/payuPayouts.js`): deduct and create a `processing` withdrawal in one transaction; call PayU Payouts; on a definite failure refund; on an unknown outcome mark `pending_review`; on acceptance mark `completed` (with a bank reference) or `processing`. Rate: 100 Sparks = ₹50. When `PAYU_MODE` is not `live` (the default is `test`), the payout is simulated and returns `completed` with a generated reference (`payuPayouts.js:21, 174-185`).

```mermaid
stateDiagram-v2
  [*] --> processing: Sparks deducted + record created (one transaction)
  processing --> failed: PayU said no (Sparks refunded)
  processing --> pending_review: timeout or 5xx (Sparks kept)
  processing --> completed: PayU confirmed with UTR
  processing --> processing: PayU accepted, not confirmed
  note right of pending_review: nothing in the code moves a withdrawal out of processing or pending_review
```

The backend guards on these routes are described in [05-known-issues.md](05-known-issues.md): `requireAuth` only enforces a login token when `REQUIRE_AUTH=true` (`backend/middleware/auth.js:27, 103-114`).

### Chat (web only)

`frontend/src/pages/Messages.jsx`, `frontend/src/services/firebaseService.js:497-740`: the chat id is the two lowercase addresses sorted and joined (`a_b`); messages go to `chats/{id}/messages`; the chat doc keeps `lastMessage` and `participants`; read state in `messageReadStatus`; reactions, edits and deletes write the message doc directly. Message lists are live `onSnapshot` queries on the whole conversation, with no paging. All of it is open in the Firestore rules, and chats are keyed by whatever `account` was at the time.

## How the mobile app differs from the web app

| Topic | Web | Mobile |
|---|---|---|
| Login | Google, email, external wallet (`main.jsx:19`) | Google only (`AuthContext.tsx:123-126`) |
| Address fallback | embedded wallet, then any linked wallet | embedded wallet, then any linked wallet, then the Privy user id (`AuthContext.tsx:77`) |
| Home feed | Subgraph directly, newest first | Backend ranked/trending feeds |
| Like state | Firestore `likedPosts` | Contract first, Firestore fallback |
| Firestore access | Firebase JS SDK | Firestore REST API with `fetch` (`mobile/src/services/firestoreService.ts:5`) |
| POL tips, chat, Sparks purchase, withdrawal | Yes | No |
| Post settings, client-side search indexing | Yes | No |
| Config | `VITE_` env vars, some hardcoded fallbacks | `EXPO_PUBLIC_` env vars with hardcoded fallbacks in `mobile/src/config/env.ts`, a second copy in `mobile/src/constants/env.ts`, and keys in `mobile/eas.json` |
| Structure | pages + hooks + services | Expo Router screens + hooks + repositories + services (and unused mock services) |
