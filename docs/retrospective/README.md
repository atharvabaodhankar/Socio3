# Socio3 retrospective (V1 and V2)

Socio3 was an Instagram-style social app built on a blockchain: posts, likes, follows and profiles were recorded by smart contracts, images were stored on IPFS, and people could tip creators. It ran only on Ethereum test networks (Sepolia, then Polygon Amoy).

**Socio3 V1 and V2 are retired.** This repository is kept as a public record. A new version, Socio3 V3, will be built from scratch with a different UI and structure. This folder is the context for that rebuild: what was built, how it really worked, what broke, and what to do differently.

Everything here was checked against the code and git history at commit `b8e4965` (17 December 2026). Where the older docs in this repo disagree with the code, the code wins. Code references are written as `path:line`.

**A cleanup pass ran after this review.** Line numbers, file counts and sizes describe the code at `b8e4965`, before that pass. The cleanup removed unreferenced files, debug logging and hard-coded credential values, and reorganised the docs, so some files and line numbers cited here no longer match the current tree. Use `git show b8e4965:<path>` to see the exact code a reference points to. Older docs are cited by their original names; they now live here:

| Name used in this folder | Current location |
|---|---|
| `STATE_MACHINES.md` | [`docs/STATE_MACHINES.md`](../STATE_MACHINES.md) |
| `Socio3V2.md` | [`docs/archive/V2_MIGRATION_PLAN.md`](../archive/V2_MIGRATION_PLAN.md) |
| `SOCIO3_BACKEND_SERVER.md` | [`docs/archive/BACKEND_SERVER_PLAN.md`](../archive/BACKEND_SERVER_PLAN.md) |
| `SOCIO3_THEGRAPH_INTEGRATION.md` | [`docs/archive/THEGRAPH_INTEGRATION_PLAN.md`](../archive/THEGRAPH_INTEGRATION_PLAN.md) |

## V1 and V2 in one paragraph each

**V1 (October 2025 to February 2026, tags `v1.0.0` and `v1.1.0`).** A React single-page app with no backend. Users connected MetaMask, the app talked to three Solidity contracts on Sepolia with ethers v6, and it read everything straight from the chain (for example `getAllPosts()` and one `isFollowing()` call per author). Likes, comments, chat, tips history and saved posts lived in Firebase Firestore with fully open rules. Uploads went from the browser to Pinata, and the Pinata keys, the NSFW-check key and the faucet password were all shipped to the browser as `VITE_` variables.

**V2 (March to December 2026).** The same contracts were redeployed on Polygon Amoy and the app was rebuilt around more services: The Graph for reads, an Express backend (Redis cache, faucet proxy, uploads, AI, feeds, payments), Privy for login, and ERC-4337 smart accounts so users did not pay gas. On top of that came AI captions and hashtags (Groq), ranked feeds, an off-chain "Sparks" token bought with Indian rupees through PayU and cashed out over UPI, an Expo mobile app, and several static marketing pages. Security work (backend auth, locked-down payment data, moderation through the backend) landed only in November and December 2026, and parts of it are still optional or incomplete.

## Reading order

1. [01-history.md](01-history.md): timeline from git, what was added when and why, and where the history shows churn.
2. [02-architecture-v2.md](02-architecture-v2.md): how the final system actually works, with the main flows end to end.
3. [03-v1-vs-v2.md](03-v1-vs-v2.md): side by side, and what each change cost in moving parts.
4. [04-limitations.md](04-limitations.md): limits that come from the design, not from bugs.
5. [05-known-issues.md](05-known-issues.md): verified bugs and risks with file and line, plus the status of every `STATE_MACHINES.md` finding.
6. [06-code-quality.md](06-code-quality.md): measured structural problems (file sizes, duplication, dead code, tests, docs drift).
7. [07-lessons-for-v3.md](07-lessons-for-v3.md): what to keep, what to drop, and decisions to make before writing V3 code.

## Terms used in these docs

- **EOA** (externally owned account): a normal wallet address controlled by one private key, such as a MetaMask account or a Privy embedded wallet.
- **Smart account**: a wallet that is itself a smart contract (here an ERC-4337 "SimpleAccount"). It is owned by an EOA and has a different address from it.
- **ERC-4337 / UserOperation / bundler**: the standard that lets a smart account send transactions without holding gas. A bundler (Pimlico here) submits them.
- **Paymaster**: a service that pays the gas for a smart account's transactions (Pimlico's paymaster here).
- **Subgraph**: an index built by The Graph from contract events, queried with GraphQL. Socio3 used a Subgraph Studio endpoint.
- **IPFS / CID / pin**: content-addressed file storage. A CID is a file's hash; Pinata "pins" files so they stay available.
- **Sparks**: Socio3's off-chain points, bought with rupees and stored in Firestore, not on chain.
- **POL**: the native token of Polygon (test POL on Amoy has no value).

## If you are building V3, read this first

These are the ten lessons with the most evidence behind them. Each is explained, with sources, in [07-lessons-for-v3.md](07-lessons-for-v3.md).

1. **Pick one identity per user before writing code.** V2 users had two or three addresses (external wallet, Privy embedded wallet, smart account) and the app's "current address" changed during login. Profiles, Sparks and chats were saved under whichever address was current at the time.
2. **Give every piece of data one owner.** Likes were stored on chain and in two Firestore collections, and the web and mobile apps read different ones, so they show different like counts.
3. **Money never goes in a client-writable database or behind optional auth.** Sparks are real rupees. For most of V2 the database was world-writable, and the backend still accepts requests without a login token unless `REQUIRE_AUTH=true` is set.
4. **Check the economics, not just the code.** Sparks can be bought for ₹0.25 to ₹0.49 each and withdrawn for ₹0.50 each, and every new address gets 50 free Sparks.
5. **Security rules on day one, not in month fourteen.** Fully open Firestore rules were committed on the first day (10 October 2025, later labelled "TEMPORARY") and stayed until 16 December 2026; social data is still world-writable.
6. **Secrets never go in the frontend or in git.** V1 shipped the Pinata key, the moderation key and the faucet password to every visitor; several API keys are still hardcoded in the repo.
7. **Don't let the client decide what is true.** Post IDs, moderation results, search indexes and AI metadata were all produced or triggered by the client, and the backend accepted them unchecked.
8. **Model every multi-step flow as an explicit state machine** with saved states, so a crash leaves something that can be retried (see `STATE_MACHINES.md`).
9. **Keep the surface small.** V2 added a backend, an indexer, a payment gateway, an AI provider, a mobile app and marketing pages in parallel; none of them got tests in the frontend or mobile app, and many features were half-finished or simulated.
10. **Write docs from the code and keep them short.** This repo had 17 root-level Markdown files (about 8,200 lines); several describe things the code never did (for example, Biconomy smart accounts and contract addresses from the wrong network).

## Things the owner needs to fill in

Open questions are marked `TODO(owner):` in each file. They cover production hosting, whether real money ever moved through PayU, production environment flags, and whether leaked keys have been rotated.
