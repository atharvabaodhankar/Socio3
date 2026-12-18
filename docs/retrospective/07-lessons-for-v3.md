# 07. Lessons for V3

The V3 stack, UI and structure are not decided. These lessons are written so they apply whatever is chosen, including the choice of whether V3 uses a blockchain at all. Each one points to the evidence in the earlier files.

## Keep

| Idea | Why it worked | Evidence |
|---|---|---|
| A read model separate from the write path | Replacing `getAllPosts()` and per-author `isFollowing()` calls with an index made feeds pageable | [01-history.md](01-history.md#transition-amoy-the-graph-backend-27-march-to-1-april-2026), `frontend/src/services/graphService.js` |
| Keys only on the server | The upload proxy and faucet proxy removed the browser-held Pinata key, NSFW key and faucet password | `backend/routes/ipfs.js`, `backend/routes/faucet.js` |
| Login without a crypto wallet | Google/email login with an embedded wallet removed the MetaMask requirement | `frontend/src/main.jsx:16-31` |
| Payment intents as an explicit state machine | `initiated → credited / failed / amount_mismatch / abandoned`, settled in one transaction, idempotent, reached by redirect, webhook or reconciliation job | `backend/services/sparksService.js:136-221`, `backend/services/payuReconcile.js` |
| Prices decided by the server | Clients pick a pack id; the server decides price and amount | `backend/config/sparksPacks.js` |
| Tests for money flows against a real database emulator | Caught races and double credits that unit tests would not | `backend/tests/payments.emulator.test.js` |
| Writing down implicit state machines | `STATE_MACHINES.md` found real defects quickly | [05-known-issues.md](05-known-issues.md#part-b-status-of-the-state_machinesmd-findings) |

## Drop

| Practice | Why | Evidence |
|---|---|---|
| Storing the same fact in several places with no owner | Likes in the contract, `likedPosts`, dead `likes`/`postStats` code and the subgraph; web and mobile show different counts | [04-limitations.md](04-limitations.md#5-the-same-fact-stored-in-several-places), A17 in [05](05-known-issues.md) |
| A database that clients write to directly with no per-user rules | Chats, comments, notifications, tip history, search and ranking inputs can all be forged or read by anyone | A10 |
| Security switches that default to off | `REQUIRE_AUTH=false`, `PAYU_MODE=test`, sandbox credential fallbacks, `NSFW_FAIL_OPEN` | A2, A5, A6, [04-limitations.md](04-limitations.md#10-no-path-from-test-to-production) |
| Two code paths for every write (smart account and plain signer) | Doubles the code and decides identity by timing | `frontend/src/hooks/useContracts.js` |
| Client-side "after the fact" steps | Post id guessed from `postCount()`, client writes the search index, client triggers AI enrichment, all failures ignored | A16, `frontend/src/pages/Upload.jsx:164-191` |
| Auto-removal by raw report count with free accounts | Three gas-free accounts remove any post permanently | Part B #9 in [05](05-known-issues.md) |
| UI that pretends | Simulated governance votes, a scripted "audit" terminal, docs naming a vendor not in the code, "censorship-resistant" copy | [04-limitations.md](04-limitations.md#9-features-that-are-only-ui) |
| Keeping replaced code and mocks | 1,406 lines of unused web files, 508 lines of unused mobile mocks, dead `handleTip` handlers | [06-code-quality.md](06-code-quality.md#dead-code) |
| One-file commits with generic messages, generated files in git | The history cannot explain the code | [06-code-quality.md](06-code-quality.md#commit-hygiene) |

## Mistakes not to repeat

1. **Identity decided by whichever hook finished last.** `account = smartAccountAddress || userAddress` (`Web3Context.jsx:76`) meant profiles, Sparks, chats and presence could land on different addresses for the same person. *Instead:* one stable user id, created once, with any wallets linked to it in a table the server owns; screens that act for the user wait for an explicit "ready" state.
2. **Money logic added before auth and rules.** Sparks shipped on 24 October 2026; backend auth arrived on 18 November and was optional; money collections were locked on 16 December. *Instead:* no endpoint that changes a balance exists until it requires a verified user and is covered by tests.
3. **No economic review.** Buy prices below the withdrawal rate, withdrawable purchased credit, and a free bonus per address (A1, A3). *Instead:* write the token's rules (who can mint, at what price, what can be withdrawn, limits) and check them for loops before building UI.
4. **Treating the client as trusted.** Moderation result, post id, metadata image URL, search index, interest scores and SuperComment amounts all came from the client (A7, A12, A16, Part B #5). *Instead:* the server (or contract) derives anything that matters from data it can verify, for example the post id from the `PostCreated` event, the image from a CID the server pinned and checked.
5. **"Log and continue" as the default error handling.** See [06-code-quality.md](06-code-quality.md#swallowed-errors). *Instead:* every multi-step flow has a saved status, and failures move it to a named state that something can retry or show.
6. **Secrets in the bundle and in git.** V1 shipped upload, moderation and faucet secrets to every browser; keys are still hardcoded in config fallbacks and in docs (A14). *Instead:* secrets live only in a secret store; config files have no fallback values; a secret scanner runs before every push.
7. **Building wide instead of deep.** In 2026 the project added a backend, an indexer, gasless accounts, AI, ranked feeds, a real-money token, payouts, a mobile app and five static pages, while the like count, identity and moderation were still unreliable. *Instead:* finish and test one loop (sign up, post, see it in a feed, interact) before adding the next system.
8. **A second client that re-implements everything.** The mobile app duplicated services, config, ABIs and smart-account setup and chose different sources of truth (likes) and fallbacks (Privy id as address). *Instead:* put business rules on the server or in one shared package that both clients use.
9. **Docs written as plans and never reconciled.** About 8,200 lines of root docs, including AI-tool context files, with wrong contract addresses and vendor names ([06-code-quality.md](06-code-quality.md#docs-drift)). *Instead:* short docs generated from or checked against the code, plus small decision records.
10. **"Temporary" settings with no expiry.** The open Firestore rule was committed on day one and labelled "TEMPORARY" in January 2026; it was replaced 14 months after the first commit, and only for money collections. *Instead:* any temporary relaxation has an owner and a date, and fails a check once the date passes.

## Decisions to make before writing V3 code

Write each answer down (a page each is enough) before starting.

1. **Identity model.** What is a user's primary id? Which wallets or accounts can link to it, who stores the link, and what happens when one is added or lost? Which address, if any, is public? How do screens know the identity is final?
2. **One source of truth per piece of data.** For each of: posts, media, profiles, usernames, follows, likes, comments, messages, tips, balances, reports, search index, ranking signals, decide the single owner (chain, database, or index) and treat everything else as a cache that can be rebuilt from it.
3. **Where money state lives.** If there is a token or credit: on chain or off chain, and why? If off chain, a double-entry ledger written only by the server, with idempotent operations, explicit statuses for every pending state, and a process that resolves each one. If real money is involved, the legal and payment-provider requirements, and whether withdrawal is limited to earned funds.
4. **Auth and access rules from day one.** Every write endpoint and every database collection starts as deny-by-default with per-user rules. No environment flag can turn auth off in production. Test and live configurations cannot silently fall back to each other.
5. **Moderation and removal.** Where content is checked (upload, publish, read), what happens when the checker is down, who can remove content, whether removal is reversible, and how report abuse by new accounts is prevented.
6. **Testing.** Which flows must have automated tests before release (at least: sign-up and identity, posting, money movements, permissions), and CI that runs them on every push.
7. **Scope for the first release.** Which features are in, and which are explicitly out until the core loop is stable. Mobile and web at once, or one first?
8. **Operations.** Where each service runs, how many instances, where scheduled jobs run, how secrets are stored and rotated, and what is logged.
9. **Doc discipline.** One README that matches the code, short decision records for choices like the above, and a rule that a change which makes a doc wrong updates that doc in the same commit.

## Questions only the owner can answer

These affect how much of the above matters for V3. They are repeated from the other files.

- `TODO(owner):` Did the deployed backend run with `PAYU_MODE=live`, `REQUIRE_AUTH=true`, `NSFW_FAIL_OPEN`, `ENABLE_PAYU_SIMULATION`? Did any real rupees move?
- `TODO(owner):` Have all keys found in the repo and its history been rotated or revoked?
- `TODO(owner):` Does V3 keep a blockchain, and if so, for what exactly (ownership, payments, social graph)?
- `TODO(owner):` Is there user data in Firebase, Pinata or Upstash that must be exported or deleted when V2 is shut down?
