# Implicit State Machines in Socio3

An *implicit state machine* is a flow that moves through states (for example "requested → paid → completed"), but where those states are never written down as one explicit `status`. Instead they are spread across loose boolean flags, URL parameters, or simply the order in which the code runs. That makes it easy to reach states nobody planned for, such as "money taken but never paid out".

This document lists every implicit state machine found in the app, what states it really has, and what can go wrong.

- **Reviewed:** `main` at commit `9e99f37` (16 December 2026)
- **Scope:** `frontend/src`, `backend`, `contracts`
- **Status:** findings only. Nothing has been fixed yet.

---

## Summary

| # | Flow | Risk | Main problem |
|---|------|------|--------------|
| 1 | Sparks withdrawal | 🔴 High | A failed payout is recorded as "completed" with a made-up UTR |
| 2 | Buying Sparks (PayU) | 🔴 High | Paid-but-not-credited, double credit, and unchecked price |
| 3 | Sparks balances (tip, welcome claim, credit) | 🔴 High | No transactions: double spend, lost Sparks, double claims |
| 4 | Login identity | 🟠 Medium | The user's address changes 2–3 times during login |
| 5 | Upload safety check | 🟠 Medium | An old file's check can overwrite the new file's result |
| 6 | Like | 🟠 Medium | Two sources of truth, and the error "undo" flips the wrong way |
| 7 | Profile setup | 🟡 Low | A partial failure leaves the profile half-saved |
| 8 | Tipping | 🟡 Low | Buying Sparks mid-tip loses the tip; shared loading flag |
| 9 | Post removal (contract) | 🟡 Low | Permanent removal that 10 free accounts can trigger |
| 10 | AI enrichment | 🟡 Low | No saved status; failures are invisible |
| 11 | Payout status display | 🟡 Low | The UI shows statuses the backend never produces |

### Facts that affect every flow below

- **Firestore is fully open.** `firestore.rules:7` has `allow read, write: if true` (marked "TEMPORARY"). Every Sparks balance, transaction and withdrawal record lives in a database that anyone can write to directly.
- **The Sparks API trusts the address it is sent.** `/api/sparks/tip`, `/api/sparks/withdraw` and `/api/sparks/claim-welcome` (`backend/routes/sparks.js:82, 105, 142`) take `fromAddress` / `userAddress` from the request body without a signature or login check. Anyone can tip or withdraw from anyone's balance.
- **The JigsawStack key is revoked.** Content moderation calls now fail, and both the upload page and the backend treat a failure as "safe" (see #5 and #10).

---

## 🔴 1. Sparks withdrawal

**Where:** `backend/services/sparksService.js:304` (`requestWithdrawalToUpi`), `backend/services/payuPayouts.js`

**Intended states:**
`requested → Sparks deducted → payout sent → completed` or `→ failed → Sparks refunded`

**Actual states:** only `completed` can ever be stored.

**What goes wrong**
- The balance is deducted first (`sparksService.js:329`), then the payout is attempted (`:339`). If the payout call throws or the server crashes in between, the Sparks are gone and **no withdrawal record is written**.
- In live mode, if PayU's token or payout request fails, the error is only logged (`payuPayouts.js:78, 81`), and the code falls through to the sandbox branch. That branch returns `status: 'completed'` (`payuPayouts.js:90`) with a **generated UTR** (`payuPayouts.js:26`). The creator sees a completed payout, but no money was sent.
- `completedAt` is always set (`sparksService.js:361`), even if the status were ever something else.
- There is no `pending`, `failed` or `refunded` state, and nothing that could move a withdrawal between them (no webhook, no status check).

**Suggested fix:** create the withdrawal record as `pending` *before* deducting. Deduct and create it in one transaction. Mark it `completed` only on a real PayU success, mark it `failed` and refund otherwise, and remove the sandbox fallback in live mode.

---

## 🔴 2. Buying Sparks (PayU)

**Where:** `backend/routes/payu.js:74` (`/initiate`), `backend/routes/payu.js:146` (`/callback`), `frontend/src/components/SparksModal.jsx:89–101`, `frontend/src/pages/Wallet.jsx:104`

**Intended states:**
`started → paid → credited` (or `→ failed`)

**Actual states:** nothing is stored until the callback runs. The final result exists only as `?payment=success|failed|error` in the Wallet URL.

**What goes wrong**
- **No record when a payment starts.** `/initiate` only signs the request. There is no `started` record to match against later.
- **Paid but never credited.** Sparks are credited only when the buyer's browser is redirected back to `/callback`. If the tab is closed after paying, nothing credits the Sparks, and nothing can reconcile it later (there is no server-to-server webhook).
- **Double credit.** A repeated callback (refresh, back button, or PayU retry) calls `creditSparks` again. The balance is updated first (`sparksService.js:153`), and only then does the transaction record with the same `txnid` fail as a duplicate. The user gets the Sparks twice and lands on an error page.
- **Unchecked price.** `/initiate` accepts both `sparksCount` and `inrAmount` from the browser (`payu.js:76`) and signs whatever it receives. A buyer can pay ₹1 for any number of Sparks.
- **Test mode skips verification.** When `PAYU_MODE` is `test`, an unverified "success" callback is accepted (`payu.js:165–166`). `/simulate-success` (`payu.js:205`) credits any amount to any address.
- **The result lives in the URL.** `?payment=success&sparks=…` shows a success banner again on every refresh, and anyone can type it.

**Suggested fix:** save a `started` payment record at `/initiate`, using server-side pack prices only. On callback, move `started → credited` in one transaction, and do nothing if it is already `credited`. Add PayU's server-to-server webhook so payments are credited even if the tab closes.

---

## 🔴 3. Sparks balances (tip, welcome claim, credit)

**Where:** `backend/services/sparksService.js:140` (`creditSparks`), `:177` (`claimWelcomeSparks`), `:213` (`tipCreatorWithSparks`)

**Implied states:** each balance moves between "before" and "after" a change. The welcome bonus moves from `not claimed` to `claimed`.

**What goes wrong**
- Every change reads the balance, then writes back a new number. There are no Firestore transactions.
- **Double spend.** Two tips or withdrawals sent at the same moment both pass the "enough balance?" check, and both go through.
- **Lost Sparks.** A tip deducts from the sender (`:242`) and credits the receiver (`:250`) in two separate writes. If anything fails in between, the Sparks disappear.
- **Double welcome claim.** `welcomeClaimed` is checked and then set in separate steps (`:177–188`), so two quick requests can both claim. Combined with #4, one person can also claim once per address.

**Suggested fix:** do every balance change inside a Firestore transaction (or a single atomic increment with a server-side check). Verify the caller owns the address before changing it.

---

## 🟠 4. Login identity

**Where:** `frontend/src/hooks/usePrivyAuth.js`, `frontend/src/hooks/useSmartAccount.js`, `frontend/src/context/Web3Context.jsx:76`

**Implied states:**
`Privy not ready → logged in → creating embedded wallet (usePrivyAuth.js:49–63) → embedded wallet ready → smart account ready` or `→ smart account failed`

**What goes wrong**
- The app's current address is `smartAccountAddress || userAddress` (`Web3Context.jsx:76`). It changes as each step finishes. In a test login, it went through **three different addresses**: the external wallet, the embedded wallet, then the smart account.
- The Sparks screens don't wait for the smart account. For example, the welcome claim uses whatever `account` is at that moment (`Wallet.jsx:180`). Profile save falls back to the plain wallet (`EditProfileModal.jsx:284`). Anything done too early is stored under a **different identity**.
- If smart account setup fails, the error is only logged (`useSmartAccount.js:62`), and the user silently stays on the plain wallet address.
- External-wallet users never get a smart account (`useSmartAccount.js:20`), so their identity rules differ from everyone else's.

**Suggested fix:** expose one explicit auth status (`loading`, `ready`, `failed`). Don't show or allow account actions until it is `ready`, and use one stable address for Sparks and profiles.

---

## 🟠 5. Upload safety check

**Where:** `frontend/src/pages/Upload.jsx:28` (state), `:66` (`handleFileSelect`), `:78` (background check)

**States:** `idle → validating → safe | unsafe | error` (written down in a comment, but not enforced)

**What goes wrong**
- Each file starts a background upload-and-check task, and the previous one is never cancelled. If you pick file A and then file B quickly, A's task can finish last and overwrite the status and `pinataResult`. **Post B can be published with A's image, or skip its own check.**
- The remove-file button (`:357`) resets the status but doesn't stop the running task, which can then set it back to `safe`.
- **A failed check counts as safe.** If the moderation API errors, the response has no `nsfw` field, so `if (validation.nsfw)` (`:100`) is false and the file is marked `safe`. There is no "check unavailable" state. With the JigsawStack key revoked, moderation is currently off without any warning.

**Suggested fix:** give each check an id and ignore results for files that are no longer selected. Add a `check_unavailable` state that blocks posting (or flags the post for review).

---

## 🟠 6. Like

**Where:** `frontend/src/hooks/useSocialInteractions.js:69` (`toggleLike`)

**States:** `liked` / `not liked`, stored in **two places**: Firestore and on-chain

**What goes wrong**
- On-chain like and unlike failures are swallowed (`:77`, `:87`). Firestore and the chain drift apart over time.
- The error handler "reverts" with `setIsLiked(!isLiked)` (`:97`). But the state was never changed before the request (it only updates after success), so this **flips it the wrong way**: a failed like shows as liked.

**Suggested fix:** pick one source of truth for likes. Update the UI optimistically and roll back to the *previous* value on error.

---

## 🟡 7. Profile setup

**Where:** `frontend/src/components/EditProfileModal.jsx` (save flow around `:250–337`)

**Implied steps:**
`check POL balance → get POL from faucet → check username → upload images → save profile on-chain (:284) → save Firestore mapping (:292)`

**What goes wrong**
- If a later step fails, the earlier ones are not undone. The profile can exist on-chain without its Firestore mapping, or the images can be uploaded with no profile.
- The steps are tracked with separate flags (`loading`, `uploading`, `checkingUsername`, `checkingBalance`, `gettingPOL`) that can overlap.

**Suggested fix:** use one `step` value, and retry or resume from the step that failed.

---

## 🟡 8. Tipping

**Where:** `frontend/src/components/TipModal.jsx`, `frontend/src/components/PostCard.jsx:82–84`

**States:** `form → sending → sent` or `→ error`, crossed with a Sparks/POL mode

**What goes wrong**
- If you don't have enough Sparks, the tip modal opens Get Sparks. Paying through PayU sends you back to `/wallet`, so **the tip you were making is lost** and has to be started again.
- In PostCard, one `isLoading` flag and one `successType` (`"tip"` or `"report"`) are shared by both the tip and report flows (`:82–84`, `:126`, `:254`).

**Suggested fix:** remember the pending tip (creator, amount, post) and reopen it after a successful purchase. Give tipping and reporting separate states.

---

## 🟡 9. Post removal (smart contract)

**Where:** `contracts/PostContract.sol:61` (`reportPost`), `:105`, `:28`

**States:** `active → reported (count) → removed`

This one is mostly explicit and well guarded: no double reports, no self-reports, and no reporting removed posts.

**What goes wrong**
- Removal is permanent. There is no `restored` state.
- The threshold is 10 reports (`:28`). New accounts are free and their gas is sponsored, so **10 throwaway accounts can remove any post**.

**Suggested fix:** move to `under_review` instead of `removed`, or weight reports by account age or activity, and add a way to restore a post.

---

## 🟡 10. AI enrichment

**Where:** `backend/routes/ai.js:52` (`/enrich-post`)

**Implied states:** `accepted (202, :60) → running → stored`

**What goes wrong**
- No status is saved anywhere. If enrichment fails, it is only logged, and the app never knows.
- If the moderation call fails, the post is treated as safe (`:91`).

**Suggested fix:** store an enrichment status on the post (`pending`, `done`, `failed`) and record moderation failures.

---

## 🟡 11. Payout status display

**Where:** `frontend/src/pages/Wallet.jsx:355–363` (`statusPill`), `frontend/src/components/PayoutReceiptModal.jsx`

**What goes wrong**
- The UI can show "Failed", "Pending" and "Processing", but the backend only ever writes `success` or `completed` (see #1). Those UI states can never actually appear.

**Suggested fix:** once #1 stores real statuses, make the UI's list of statuses match the backend's.

---

## General approach for fixing these

1. Give each risky flow **one `status` field** with a fixed list of allowed transitions.
2. **Save the new status before any side effect** (deducting, paying, crediting), so a crash always leaves a record that can be retried or refunded.
3. Make every balance change a **single transaction**.
4. Make payment and payout callbacks **idempotent**: handling the same `txnid` twice must have no extra effect.
5. **Lock down Firestore rules**, and require proof of address ownership on the Sparks API.
