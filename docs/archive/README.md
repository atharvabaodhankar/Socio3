# Archive

These documents are kept for history. **They are not accurate descriptions of the final code.** Most were written before or during a change, as plans or as prompts for an AI coding agent, and the code moved on after them. Contract addresses, file names, env var names and hosting details in them may be out of date.

For how the finished V2 worked, start with the [root README](../../README.md).

| File | What it is | Era |
|---|---|---|
| [V1_DESIGN.md](V1_DESIGN.md) | The original design document: screens, user flows, contract design, colours | V1 (Sepolia) |
| [FEATURES.md](FEATURES.md) | Long feature catalogue. Mixes V1 and V2: some contract addresses, the CSS stack and deployment notes are V1-era. Not re-checked against the code. | V1 → V2 |
| [MIGRATION_REPORT.md](MIGRATION_REPORT.md) | Short report on the move to Polygon Amoy, The Graph and the backend cache | Early V2 (April 2026) |
| [V2_MIGRATION_PLAN.md](V2_MIGRATION_PLAN.md) | The full phase-by-phase V1 → V2 migration plan (backend, The Graph, Privy, ERC-4337), written as instructions for an AI agent | V2 plan |
| [BACKEND_SERVER_PLAN.md](BACKEND_SERVER_PLAN.md) | Plan for the Express backend (IPFS cache, faucet proxy), written as instructions for an AI agent | V2 plan |
| [THEGRAPH_INTEGRATION_PLAN.md](THEGRAPH_INTEGRATION_PLAN.md) | Plan for the subgraph and for rewiring the frontend to GraphQL, written as instructions for an AI agent | V2 plan |
| [V2_BUILD_LOG.md](V2_BUILD_LOG.md) | Agent walkthrough of what was built in each V2 phase (May–June 2026) | V2 |

Secret values that appeared in these files have been replaced with placeholders such as `<faucet-master-password>`.
