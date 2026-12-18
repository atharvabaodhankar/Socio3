# Implicit State Machines in Socio3

An *implicit state machine* is a flow that moves through states (for example "requested → paid → completed"), but where those states are never written down as one explicit `status`. Instead they are spread across loose boolean flags, URL parameters, or simply the order in which the code runs. That makes it easy to reach states nobody planned for, such as "money taken but never paid out".

This document lists the implicit state machines found in the app, what states they really have, what could go wrong, and whether each problem has since been fixed.

- **First review:** `main` at commit `9e99f37` (16 December 2026). All 11 findings were open.
- **Re-checked:** against `main` at commit `b8e4965`, by reading the code. Nothing was run. Line numbers below refer to that code (frontend line numbers were refreshed again after debug `console.log` calls were removed).
- **Scope:** `frontend/src`, `backend`, `contracts`, `firestore.rules`

Status key: ✅ fixed · 🟨 partly fixed · ❌ still open · ✏️ the original claim was inaccurate and has been corrected.

---

## Summary

| # | Flow | Risk | Status | What is left |
|---|------|------|--------|--------------|
| F1 | Firestore rules | 🔴 | 🟨 | Sparks collections are locked; most other collections are still world-writable |
| F2 | Sparks API trusts the body address | 🔴 | 🟨 | Token checks exist, but requests without a token pass unless `REQUIRE_AUTH=true` |
| F3 | Content moderation key | 🟠 | 🟨 | Uploads now fail closed; AI enrichment still treats failures as safe |
| 1 | Sparks withdrawal | 🔴 | 🟨 | `processing` / `pending_review` are never resolved; test mode still fakes success |
| 2 | Buying Sparks (PayU) | 🔴 | ✅ mostly | Test-mode hashes can be forged; reconcile can starve; simulate route has no auth |
| 3 | Sparks balances | 🔴 | ✅ mostly | Welcome bonus can be claimed once per linked address |
| 4 | Login identity | 🟠 | ❌ | Unchanged |
| 5 | Upload safety check | 🟠 | ✅ | Videos are never checked |
| 6 | Like | 🟠 | ❌ | Unchanged |
| 7 | Profile setup | 🟡 | ❌ | Unchanged in substance |
| 8 | Tipping | 🟡 | ❌ | Unchanged |
| 9 | Post removal (contract) | 🟠 | ❌ ✏️ | Removal happens at **3** reports, not 10 |
| 10 | AI enrichment | 🟡 | ❌ | Also has no auth |
| 11 | Payout status display | 🟡 | 🟨 | "Failed" still never shows; refunds show a raw `refunded` label |

---

## Facts that affect every flow

### F1. Firestore rules: 🟨 partly fixed

- ✅ The catch-all `allow read, write: if true` is gone (`firestore.rules:4-7`).
- ✅ `spark_transactions` (`:17-19`), `spark_withdrawals` (`:22-24`) and `payment_intents` (`:27-29`) are `read, write: if false`. `users_sparks` is read-only for clients (`:11-14`). Only the backend (Admin SDK) can change balances.
- ❌ `allow read, write: if true` remains on likes, comments, postStats, chats and messages, messageReadStatus, users, tips, welcomeGifts, savedPosts, likedPosts, notifications, reports, removals, postSettings, userInterests, posts and postMetadata (`firestore.rules:33-108`). Anyone can still forge tip notifications (`:82-84`), overwrite user search mappings (`users`, `:57-59`) or edit post metadata, including its `safe` flag (`:106-108`).

### F2. The Sparks API trusts the address it is sent: 🟨 partly fixed

- ✅ `/claim-welcome`, `/tip` and `/withdraw` now go through `requireAuth` (`backend/routes/sparks.js:87, 117, 167`). When a Privy token is sent, the middleware rejects a body `fromAddress` / `userAddress` that is not one of the user's linked wallets or the smart account derived from one (`backend/middleware/auth.js:136-153`).
- ❌ A request **without** a token is let through with no ownership check unless `REQUIRE_AUTH=true` (`auth.js:103-113`). The default is `false` (`auth.js:26`, `backend/.env.example`). The routes still take the address from the body (`sparks.js:89, 128, 175`). In the default setup, anyone can still tip or withdraw from any address by leaving the token out.
- The web app sends no `Authorization` header at all if `getAccessToken` fails (`frontend/src/services/authToken.js:12-17`).
- Related: `/api/payu/initiate` and `/api/payu/simulate-success` have no auth (`backend/routes/payu.js:90, 299`); `/api/sparks/transactions/:address` is public (`sparks.js:49`).

### F3. Content moderation (JigsawStack): 🟨 partly fixed

- The first review said the JigsawStack key was revoked. That is a runtime fact and cannot be checked from the code, which only reads `JIGSAWSTACK_API_KEY` from the environment (`backend/routes/ipfs.js:15`, `backend/routes/ai.js:74`).
- ✅ Uploads now fail closed: in production a missing key (`ipfs.js:264-267`) or a failed check (`ipfs.js:304-312`) blocks the upload, unless `NSFW_FAIL_OPEN=true`.
- ❌ `/api/ai/enrich-post` still treats a failed check, or a missing key, as safe (`ai.js:70`, `ai.js:89-92`). See #10.

---

## 🔴 1. Sparks withdrawal: 🟨 partly fixed

**Where:** `backend/services/sparksService.js:386` (`requestWithdrawalToUpi`): deduction `:412-439`, payout `:443-453`, unknown outcome `:458-489`, refund `:492-523`, success `:527-549`; `backend/services/payuPayouts.js:15`.

**Intended states:** `requested → Sparks deducted → payout sent → completed`, or `→ failed → Sparks refunded`.

| Original problem | Status | Evidence |
|---|---|---|
| Balance deducted first; a crash before the payout loses the Sparks with no record | 🟨 | The deduction and a `processing` withdrawal record are now written in one transaction (`sparksService.js:412-439`). But the ledger entry is written only later, so a crash leaves a withdrawal stuck at `processing` with no history entry, and nothing re-checks it. |
| In live mode a failed PayU call falls through to the sandbox branch and returns a fake `completed` with a made-up UTR | ✅ | Every live failure returns early with `definitive: true` or `false` (`payuPayouts.js:49-170`). |
| `completedAt` is always set | ✅ | Set only when the status is `completed`; otherwise `acceptedAt` (`sparksService.js:535`). |
| No `pending` / `failed` / `refunded` states, nothing moves a withdrawal between them | 🟨 | `processing`, `pending_review` (`:462`), `failed` with refund (`:504-519`) and `completed` now exist. Nothing ever reads `spark_withdrawals` again (no payout webhook or status poll), so `processing` and `pending_review` are effectively final. |

**Still open:** `PAYU_MODE` defaults to `test` (`payuPayouts.js:21`), and test mode returns `completed` with a `UTR_TEST_` reference (`payuPayouts.js:173-185`). A production server that forgets `PAYU_MODE=live` would record fake completed payouts; there is no `NODE_ENV` guard.

**Suggested fix (remaining):** add a payout status poll or webhook that resolves `processing` / `pending_review`, and refuse test mode when `NODE_ENV=production`.

---

## 🔴 2. Buying Sparks (PayU): ✅ mostly fixed

**Where:** `backend/routes/payu.js:90` (`/initiate`), `:189` (`/callback`), `:265` (`/webhook`), `:299` (`/simulate-success`); `backend/services/sparksService.js:136` (`settlePaymentIntent`); `backend/services/payuReconcile.js:47` (`reconcileOpenPayments`); the 10-minute reconcile timer in `backend/server.js`; `backend/config/sparksPacks.js`; `frontend/src/components/SparksModal.jsx:88-102`; `frontend/src/pages/Wallet.jsx:104-145`.

**States now stored:** a `payment_intents` record moves `initiated → credited` (or failed / abandoned).

| Original problem | Status | Evidence |
|---|---|---|
| No record when a payment starts | ✅ | An `initiated` intent is written at `/initiate` (`payu.js:145-154`). |
| Paid but never credited if the tab closes | ✅ | Server-to-server webhook that re-verifies with PayU (`payu.js:265-284`), plus a reconcile job (`payuReconcile.js:47-86`) on a timer in `server.js`. |
| Double credit on a repeated callback | ✅ | `settlePaymentIntent` runs in one transaction and returns `already_credited` (`sparksService.js:141-150`); `creditSparks` also checks the `txnid` inside its transaction (`:78-89`). |
| Price comes from the browser | ✅ | The pack is looked up on the server (`payu.js:107-122`, `sparksPacks.js:6-11`) and the paid amount must match the intent (`sparksService.js:183-193`). |
| Test mode skips verification; `/simulate-success` credits anyone | 🟨 | The callback always checks the reverse hash now (`payu.js:208-219`). But test mode is normally run with PayU's public sandbox key and salt, so a valid hash can be forged there. `/simulate-success` needs a non-production server and `ENABLE_PAYU_SIMULATION=true` (`payu.js:300-308`), but still has no auth and credits any address. (The hard-coded sandbox fallbacks in `backend/services/payu.js` were removed during the repository cleanup; the key and salt must now come from the environment.) |
| The result lives in the URL and the banner reappears on refresh | ✏️ | The URL is cleaned with `replaceState` (`Wallet.jsx:120, 128, 136, 143`), and that was already true at `9e99f37`, so the refresh claim was wrong. A typed `?payment=success` still shows a fake banner, but crediting is server-side only, so this is cosmetic. |

**New issue:** the reconcile query is `status == 'initiated'` with `limit(50)` and no ordering (`payuReconcile.js:48-51`). Intents older than 3 days are skipped (`:59`) but stay `initiated`. Once 50 stale intents pile up, newer ones may never be reconciled.

---

## 🔴 3. Sparks balances (tip, welcome claim, credit): ✅ mostly fixed

**Where:** `backend/services/sparksService.js:58` (`creditSparks`), `:227` (`claimWelcomeSparks`), `:276` (`tipCreatorWithSparks`), `:412` (withdrawal deduction).

| Original problem | Status | Evidence |
|---|---|---|
| No Firestore transactions | ✅ | All four use `db.runTransaction` (`:78`, `:236`, `:308`, `:412`). |
| Double spend from parallel requests | ✅ | Balance check and write are in one transaction (`:309-330`, `:413-425`). |
| Tip deducts and credits in separate writes | ✅ | Sender, receiver, ledger and notification are written in one transaction (`:325-367`). |
| Double welcome claim | 🟨 | Fixed per address (`:239-255`). Still open per person: the claim is keyed by address (`:232`), and auth accepts any linked wallet or its derived smart account (`auth.js:91-97`), so one person can claim with the embedded wallet, again with its smart account, and once more per extra linked wallet. |

---

## 🟠 4. Login identity: ❌ still open

**Where:** `frontend/src/hooks/usePrivyAuth.js:13-47` (address resolution), `:50-75` (auto-create embedded wallet); `frontend/src/hooks/useSmartAccount.js:17-75`; `frontend/src/context/Web3Context.jsx:61`.

**Implied states:** `Privy not ready → logged in → creating embedded wallet → embedded wallet ready → smart account ready`, or `→ smart account failed`.

- ❌ The app's address is `smartAccountAddress || userAddress` (`Web3Context.jsx:61`). It changes as each step finishes; a test login went through three different addresses.
- ❌ Sparks and profile actions don't wait for the smart account. The welcome claim uses whatever `account` is at that moment (`Wallet.jsx:191`). Profile save uses `smartAccountClient || signer` (`EditProfileModal.jsx:250`) and writes the search mapping under `account` (`:258`).
- ✏️ A smart-account failure is now stored in state (`useSmartAccount.js:63`), but `Web3Context` only reads `isReady` (`Web3Context.jsx:19`) and never exposes the error, so the user still silently stays on the plain wallet address.
- ❌ External-wallet users never get a smart account (`useSmartAccount.js:20-29`).

**Suggested fix:** expose one auth status (`loading`, `ready`, `failed`), block account actions until `ready`, and use one stable address for Sparks and profiles.

---

## 🟠 5. Upload safety check: ✅ fixed

**Where:** `frontend/src/pages/Upload.jsx:28` (state), `:68` (`selectionIdRef`), `:70` (`handleFileSelect`), `:123-135` (gate before posting), `:341` (remove button); `backend/routes/ipfs.js:227` (`/upload`), `:264-267`, `:292-312`.

| Original problem | Status | Evidence |
|---|---|---|
| An older file's check can overwrite the newer file's result | ✅ | Results for an older selection are ignored (`Upload.jsx:73, 86, 102`). |
| The remove button doesn't stop the running check | ✅ | It bumps the selection id (`Upload.jsx:341`). |
| A failed check counts as safe | ✅ | Moderation now runs on the backend and fails closed (`ipfs.js:304-312`); the page has an `error` state that blocks posting (`Upload.jsx:130`). |

**New issue:** only images are moderated (`ipfs.js:263, 293`), so videos are never checked. Outside production, a missing key skips the check entirely (`ipfs.js:264, 293`).

---

## 🟠 6. Like: ❌ still open

**Where:** `frontend/src/hooks/useSocialInteractions.js:69` (`toggleLike`).

**States:** `liked` / `not liked`, stored in two places: Firestore and on-chain.

- ❌ On-chain like and unlike failures are only logged as warnings (`:77`, `:87`), so Firestore and the chain drift apart.
- ❌ The error handler "reverts" with `setIsLiked(!isLiked)` (`:97`). The state only changes after success (`:79`, `:89`), so this flips it the wrong way: a failed like shows as liked.

**Suggested fix:** pick one source of truth. Update the UI optimistically and roll back to the *previous* value on error.

---

## 🟡 7. Profile setup: ❌ still open

**Where:** `frontend/src/components/EditProfileModal.jsx:214` (`handleSave`): on-chain save `:250`, Firestore mapping `:256-261`, welcome POL `:271-273`.

- ❌ A failure in a later step does not undo earlier ones. Images can be uploaded with no profile, and a profile can exist on-chain without its search mapping; the mapping error is caught and only logged (`:260`).
- ✏️ The step order has changed: the welcome POL request is now fired after a new profile is saved, without waiting (`:271-273`), and the POL balance check is skipped for smart-account users (`:60`).
- ❌ Progress is still tracked with separate flags: `loading` (`:21`), `uploading` (`:22`), `checkingUsername` (`:23`), `checkingBalance` (`:46`), `gettingPOL` (`:47`).

**Suggested fix:** use one `step` value and retry or resume from the failed step.

---

## 🟡 8. Tipping: ❌ still open

**Where:** `frontend/src/components/TipModal.jsx:58, 470, 574`; `frontend/src/components/PostCard.jsx:82-84, 126, 181, 248, 274`.

- ❌ If the user lacks Sparks, the tip modal opens Get Sparks (`TipModal.jsx:470`). That submits a full-page form to PayU (`SparksModal.jsx:88-102`), and PayU always returns to `/wallet`, so the tip in progress is lost. No pending tip is saved.
- ❌ In `PostCard`, the tip and report flows share one `isLoading` flag (`:82`, set at `:126` and `:248`) and one `successType` (`:84`, set at `:181` and `:274`).

**Suggested fix:** remember the pending tip and reopen it after a successful purchase; give tipping and reporting separate state.

---

## 🟠 9. Post removal (smart contract): ❌ still open, claim corrected

**Where:** `contracts/PostContract.sol:27` (`reportThreshold = 10`), `:61` (`reportPost`), `:84-102` (`_checkAutoRemoval`), `:104` (`_removePost`), `:111` (`manuallyRemovePost`).

**States:** `active → reported (count) → removed`. Double reports, self-reports and reporting removed posts are all blocked.

- ❌ Removal is permanent; nothing sets `isRemoved` back to `false`.
- ✏️ The first review said 10 reports remove a post. In fact `_checkAutoRemoval` also removes any post at **3** reports (`PostContract.sol:95-100`), with no likes check despite the comment. The contract has not changed since the first review, so the original claim was wrong. With free, gas-sponsored accounts, **3 throwaway accounts can remove any post**. Risk raised from 🟡 to 🟠.

**Suggested fix:** move to `under_review` instead of `removed`, weight reports by account age or activity, and add a way to restore a post.

---

## 🟡 10. AI enrichment: ❌ still open

**Where:** `backend/routes/ai.js:52` (`/enrich-post`), `:60` (202 response), `:70` and `:91` (safe fallbacks), `:140-142` (failure only logged).

- ❌ No status is saved; failures are only logged.
- ❌ A failed moderation call is treated as safe (`:91`), and so is a missing key (`:70`).
- **New issue:** `/enrich-post` has no auth, so anyone can overwrite any post's AI metadata and search index (`ai.js:52, 134-137`). The `postMetadata` Firestore rules are open too (`firestore.rules:106-108`).

**Suggested fix:** store `pending` / `done` / `failed` on the post, record moderation failures, and require auth.

---

## 🟡 11. Payout status display: 🟨 partly fixed

**Where:** `frontend/src/pages/Wallet.jsx:366-377` (`statusPill`); `frontend/src/components/PayoutReceiptModal.jsx:63`.

- 🟨 The backend ledger now writes `processing` (`sparksService.js:474, 546`) and `completed`, and the UI maps `processing` and `pending_review` to "Processing" (`Wallet.jsx:373`, `PayoutReceiptModal.jsx:63`).
- ❌ `failed` is only written to `spark_withdrawals` (`sparksService.js:505`), which clients cannot read. The ledger entry for a failure is `type: 'withdrawal_refund'`, `status: 'refunded'` (`:513, 518`); `statusPill` has no case for it and shows the raw word. The "Failed" pill still never appears.

---

## General approach for fixing these

1. Give each risky flow **one `status` field** with a fixed list of allowed transitions.
2. **Save the new status before any side effect** (deducting, paying, crediting), so a crash always leaves a record that can be retried or refunded.
3. Make every balance change a **single transaction**. *(Done for Sparks.)*
4. Make payment and payout callbacks **idempotent**. *(Done for purchases; payouts still have no callback.)*
5. **Lock down Firestore rules** for every collection, and turn on `REQUIRE_AUTH` so the Sparks API always requires proof of address ownership.
