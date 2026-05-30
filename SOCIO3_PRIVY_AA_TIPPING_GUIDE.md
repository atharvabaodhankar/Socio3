# Socio3 V2 Developer Guide: Privy Account Abstraction & Tipping Balance Routing

This document explains the architecture of Socio3's **Privy + ERC-4337 Account Abstraction (AA)** integration, details why native POL balances can get stuck in the raw owner wallet (EOA) instead of the Smart Account, and outlines how the platform handles bridging and automatic onboarding.

---

## 1. Architectural Concept: EOA vs. Smart Account (AA)

When a user registers or logs in via a social account (Google or Email) in Socio3 V2, the Privy SDK provisions a blockchain identity that splits into two distinct layers:

```mermaid
graph TD
    User[User: Google / Email Login] -->|Privy Auth| EOA[1. Owner Wallet EOA - 0x8be102...]
    EOA -->|Acts as signer/key for| AA[2. Smart Account Contract - 0x7B0e95...]
    AA -->|Executes sponsored transactions| Socio3[Socio3 Smart Contracts]
```

### Layer 1: The Privy Owner Wallet (EOA)
*   **Address**: Unique raw external address (e.g. `0x8be102bE71C40Ef17a854E1AEc3447eA41f4BFE5`).
*   **Purpose**: Acts as the cryptographic "private key" or authenticator. It resides secure inside Privy's HSM.
*   **Gas Requirement**: 0 POL. Since all social transactions (posts, likes, follows) are sponsored by the Pimlico paymaster, this EOA key **never** needs gas to sign social actions.
*   **Profile Identity**: This address is **not** the user's active Socio3 profile address.

### Layer 2: The Smart Account (AA Contract Wallet)
*   **Address**: Deterministic simple smart account contract address (e.g. `0x7B0e955a9eE70ba8DF0c7700a9cF794B9C432e38`).
*   **Purpose**: The user's actual **active Socio3 profile identity**. All contract writes are routed through this smart contract, and all posts, comments, likes, and followers are registered under this address.
*   **Native Balance**: This address **must** hold a native balance (POL) in order to send real peer-to-peer tips to other creators.

---

## 2. Why POL Gets "Stuck" in the EOA (The Root Cause)

Developers may notice test POL residing in the EOA address (e.g. `0x8be102bE7...`) while the active Smart Account (e.g. `0x7B0e955a...`) remains at `0 POL`. This happens due to three main factors:

### Cause A: Initial Connection Race Condition
When the React application first mounts or a user logs in, the Privy SDK loads immediately and returns the active EOA address. However, the Smart Account hook (`useSmartAccount.js`) takes a few seconds to retrieve the EIP-1193 provider, connect to the Pimlico Bundler, and calculate the deterministic smart contract address.

During this brief window:
1.  The global `account` context defaults to the EOA address.
2.  If the automatic welcome gift system or faucet checks fire immediately on mount, they will query the EOA's balance and trigger a faucet deposit **directly to the EOA address** instead of the Smart Account address.
3.  Once the Smart Account finishes initializing, `account` switches to the AA address, leaving the newly received POL stranded on the EOA.

### Cause B: Developer Testing & Manual Faucet Requests
If developers or administrative testers run manual faucet routines (like `testFirebaseWelcomeSystem()`) in the dev console, they often query the raw active address returned by the Privy provider before the smart account is initialized.

### Cause C: External Direct Transfers
If another user or external wallet tries to send POL directly to the user's Google email address using Privy's out-of-app transfer tools, Privy defaults the recipient destination to the raw EOA address instead of the Socio3 custom Smart Account contract.

---

## 3. The Socio3 Resilient Solution

To handle these scenarios, the V2 architecture implements a three-part self-healing balance system:

### Solution 1: Silent Onboarding Welcome Gift
When a Privy user creates their profile for the first time in `EditProfileModal.jsx`, the transaction is processed sponsored and completely gaslessly. 

The moment profile creation completes successfully, a background routine triggers:
```javascript
// EditProfileModal.jsx
if (isNewProfile) {
  requestTestPOLAdmin(account) // account resolves to Smart Account address
    .then(res => {
      if (res.success) {
        console.log('[Onboarding] Welcome POL gift deposited directly to Smart Account!');
        markUserAsWelcomed(account, res).catch(() => {});
      }
    });
}
```
This guarantees all new users receive tipping power directly inside their active Smart Account silently upon onboarding.

### Solution 2: EOA Balance Detection & Bridging (The Transfer Card)
Inside `Wallet.jsx`, the app fetches **both** the Smart Account balance and the Privy EOA balance. 

If any POL balance is detected in the EOA owner wallet (`eoaBalance > 0.005 POL`), the Wallet page dynamically renders a premium alert banner prompting the user to bridge their funds:

```javascript
// Wallet.jsx
const handleTransferEoa = async () => {
  // Retain 0.005 POL in EOA as a minor gas buffer
  const amountToTransfer = parseFloat(eoaBalance) - 0.005;
  
  // Send native transfer transaction from EOA directly to Smart Account Address
  const tx = await signer.sendTransaction({
    to: smartAccountAddress,
    value: ethers.parseEther(amountToTransfer.toString())
  });
  await tx.wait(); // Balance successfully bridged!
};
```
This allows users to instantly rescue any stuck POL in their EOA and transfer it directly to their active tipping wallet in one click.

### Solution 3: Insufficient Balance UX Guidance
If a user tries to tip a post in `TipModal.jsx` but has `0 POL` in their Smart Account, the modal detects this and displays a friendly notice pointing them to the Wallet page:
> "💡 Have test POL in your Privy owner wallet? Go to the Wallet page to easily transfer it to your Smart Account address!"

---

## 4. Developer Best Practices for Future Features

When writing new features or hooks in Socio3 V2, adhere to the following rules:

1.  **Always use `account` from `useWeb3()`**: 
    The global `account` property is programmatically shimmed. It resolves to the **Smart Account** for Privy social logins, and the **MetaMask EOA** for legacy wallet connections. Never bypass this to read `user.wallet.address` directly.
2.  **Await Smart Account Readiness (`isSmartAccountReady`)**:
    If a page relies on executing sponsored transactions, verify that `isSmartAccountReady` (or `contractsReady`) is `true` before enabling interactive action buttons.
3.  **Ensure Balance Checks query the Active Account**:
    When checking if a user has sufficient balance (e.g. for tips, purchases, or gas), always query the active `account` balance:
    ```javascript
    const balance = await provider.getBalance(account);
    ```
