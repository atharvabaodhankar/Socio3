# Socio3 V2 Developer Guide: Privy Account Abstraction & Tipping Balance Routing

This document explains the architecture of Socio3's **Privy + ERC-4337 Account Abstraction (AA)** integration, details why native POL balances can get "stuck" in the raw owner wallet (EOA), and documents all solutions implemented to handle this gracefully.

> [!IMPORTANT]
> This guide is mandatory reading before touching any faucet, tipping, or balance-checking code.

---

## 1. The Two-Address Identity Model

When a user registers via Google or Email in Socio3 V2, Privy provisions a blockchain identity split into two distinct layers:

```mermaid
graph TD
    User[User: Google / Email Login] -->|Privy Auth| EOA[1. Owner Wallet EOA\n0x8be102bE...]
    EOA -->|Acts as signer/key for| AA[2. Smart Account Contract\n0x7B0e955a...]
    AA -->|Executes sponsored transactions| Socio3[Socio3 Smart Contracts]
    Paymaster[Pimlico Paymaster] -->|Sponsors gas for all social ops| AA
```

### Layer 1: The Privy Owner Wallet (EOA)

| Property | Value |
|----------|-------|
| **Type** | Standard Externally Owned Account |
| **Example** | `0x8be102bE71C40Ef17a854E1AEc3447eA41f4BFE5` |
| **Key Storage** | Privy HSM (Hardware Security Module) — never exposed |
| **Gas Needed** | None — signs UserOperations, never submits transactions |
| **Socio3 Role** | Cryptographic authenticator only — NOT the profile address |

### Layer 2: The Smart Account (ERC-4337 Contract Wallet)

| Property | Value |
|----------|-------|
| **Type** | `SimpleSmartAccount` (Permissionless.js) |
| **Example** | `0x7B0e955a9eE70ba8DF0c7700a9cF794B9C432e38` |
| **Address Derivation** | Deterministic from EOA address + salt |
| **Gas Needed** | Gas is sponsored by Pimlico for social ops; POL needed for tips |
| **Socio3 Role** | **Active profile address** — all posts, follows, tips registered here |

> [!NOTE]
> For **MetaMask users**, there is no Smart Account layer. Their MetaMask EOA IS both the signer and the profile address. `smartAccountClient` will be `null` and `account === privyUserAddress`.

---

## 2. Why POL Gets "Stuck" in the EOA

### Root Cause: Faucet Gas Limit Mismatch

The standard Polygon Amoy faucet (and our backend `/api/faucet`) sends a **plain native transfer** with a fixed gas limit of ~25,000 gas.

**When sent to an EOA**: ✅ Costs 21,000 gas → succeeds always.

**When sent to a deployed Smart Account contract**: ❌ The contract's `receive()` function delegates to the ERC-4337 SimpleAccount implementation contract via a DELEGATECALL — consuming >25,000 gas → **transaction reverts silently**. The POL is consumed as gas by the revert and does not reach the recipient.

This was confirmed on-chain by examining transaction receipt `status: "0x0"` for a faucet tx targeting a Smart Account address.

### Cause A: Initialization Race Condition

1. React mounts → Privy SDK loads immediately → returns EOA address
2. `useSmartAccount.js` takes ~2-3 seconds to initialize (fetches provider, connects to Pimlico, calculates deterministic Smart Account address)
3. If faucet/welcome-gift fires before Smart Account initializes → `account` defaults to EOA → faucet → EOA ✅ (actually works, intentional now)
4. After Smart Account initializes → `account` switches to Smart Account address → POL is on EOA, not Smart Account

### Cause B: External Transfers

If another user or service sends POL to "the user's address" obtained from Privy's out-of-app tools, it goes to the EOA (the simpler address type to display). The Smart Account address is different and not shown by default.

### Cause C: Developer Testing

Manual faucet calls in browser console before Smart Account initialization always hit the EOA address.

---

## 3. The Socio3 Resilient Solution (All Three Parts)

### Solution 1: Faucet Always Routes to EOA ✅

**All faucet calls** in the app explicitly route to the EOA, not the Smart Account:

```javascript
// EditProfileModal.jsx — Welcome gift on new profile creation
const faucetRecipient = privyUserAddress || account;
// privyUserAddress = EOA (always set)
// account = Smart Account (the fallback is for MetaMask users where they're equal)
requestTestPOLAdmin(faucetRecipient);

// Wallet.jsx — Manual faucet request button
const faucetRecipient = privyUserAddress || account;
const result = await requestTestPOLAdmin(faucetRecipient);
// Shows message: "POL received in your Privy EOA! Transfer it below to tipping."
```

**Why this is safe**: For MetaMask users, `privyUserAddress === account`, so the same address gets the faucet. For Privy users, the EOA receives the POL and can bridge it in one click.

### Solution 2: EOA→Smart Account Bridge Card (Wallet Page) ✅

The Wallet page detects POL balance on the EOA and renders a premium bridge card:

```javascript
// Wallet.jsx — Fetch both balances
const fetchBalance = async () => {
  const balance = await provider.getBalance(account); // Smart Account
  setBalance(ethers.formatEther(balance));

  if (smartAccountAddress && privyUserAddress) {
    const eoaBal = await provider.getBalance(privyUserAddress); // EOA
    setEoaBalance(ethers.formatEther(eoaBal));
  }
};

// One-click bridge: EOA → Smart Account
const handleTransferEoa = async () => {
  const amountToTransfer = parseFloat(eoaBalance) - 0.005; // Retain 0.005 as EOA gas buffer
  const tx = await signer.sendTransaction({
    to: smartAccountAddress,
    value: ethers.parseEther(amountToTransfer.toFixed(6))
  });
  await tx.wait();
};
```

The bridge card appears whenever: `eoaBalance > 0.005 POL AND smartAccountAddress !== null`

### Solution 3: TipModal Smart Balance Detection ✅

`TipModal.jsx` now handles both Privy and MetaMask paths with intelligent UX:

```javascript
// TipModal.jsx — Dual path tipping
if (smartAccountClient) {
  // Privy: Gas sponsored, tip value from Smart Account
  const hash = await smartAccountClient.sendTransaction({
    to: recipientAddress,
    value: parseEther(amount),
  });
} else {
  // MetaMask: User pays gas + tip value from EOA
  const tx = await signer.sendTransaction({
    to: recipientAddress,
    value: ethers.parseEther(amount),
  });
}
```

**UX States in TipModal**:

| Smart Account Balance | EOA Balance | UI Shown |
|-----------------------|-------------|----------|
| > 0 | any | Normal tip UI — send button enabled |
| 0 | > 0.005 POL | 🟡 Amber bridge banner → link to `/wallet` |
| 0 | 0 | 🔵 Blue faucet banner → link to `/wallet` |

---

## 4. PostCard Tipping (Via Smart Contract)

PostCard uses a different tip path — it goes through the `SocialContract.tipPost()` function, which records the tip on-chain and emits an event indexed by The Graph:

```javascript
// useContracts.js — tipPost() function
const tipPost = async (postId, recipientAddress, amount) => {
  if (smartAccountClient) {
    // Privy: gasless contract call — tip amount from Smart Account
    const hash = await smartAccountClient.writeContract({
      address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
      abi: SOCIAL_CONTRACT_ABI,
      functionName: 'tipPost',
      args: [BigInt(postId), recipientAddress],
      value: parseEther(amount.toString())
    });
    return { hash };
  }

  // MetaMask fallback: ethers.js contract write
  const value = ethers.parseEther(amount.toString());
  const tx = await socialContract.tipPost(postId, recipientAddress, { value, ...fees });
  await tx.wait();
  return tx;
};
```

> [!CAUTION]
> **NEVER use `sendTransaction()` for contract calls with calldata**. Permissionless.js `sendTransaction()` drops the `data` field in UserOperations — use `writeContract()` instead. `sendTransaction()` is only safe for plain ETH transfers (no calldata).

---

## 5. Developer Rules Checklist

### ✅ DO

```javascript
// 1. Use account from useWeb3() — it's the correct active address
const { account, privyUserAddress, smartAccountClient } = useWeb3();

// 2. Faucet → EOA always
const faucetTarget = privyUserAddress || account;
await requestTestPOLAdmin(faucetTarget);

// 3. Contract calls → writeContract()
await smartAccountClient.writeContract({ address, abi, functionName, args });

// 4. Plain ETH transfers → sendTransaction() is fine (no calldata)
await smartAccountClient.sendTransaction({ to: recipientAddress, value });

// 5. Balance check → provider.getBalance(account) (Smart Account balance)
const balance = await provider.getBalance(account);

// 6. Await smart account readiness
const { isSmartAccountReady } = useWeb3();
if (!isSmartAccountReady) return; // don't proceed yet

// 7. Always null-check smartAccountClient (MetaMask users have null)
if (smartAccountClient) {
  // Privy path
} else if (signer) {
  // MetaMask path
}
```

### ❌ DON'T

```javascript
// ❌ Faucet to Smart Account — will REVERT
await requestTestPOLAdmin(account); // when account = Smart Account

// ❌ sendTransaction() for contract calls
await smartAccountClient.sendTransaction({ to: contractAddress, data: encodedCall });

// ❌ Reading wallet address from Privy directly
import { usePrivy } from '@privy-io/react-auth';
const { user } = usePrivy();
user.wallet.address; // WRONG — bypasses Smart Account abstraction

// ❌ Assuming EOA === Smart Account for Privy users
const isOwn = address === account; // may fail if address is EOA but account is SA

// ❌ Contract write with ethers.js when smartAccountClient exists
await socialContract.likePost(postId); // won't be gasless for Privy users
```

---

## 6. Context Values Reference

```javascript
const {
  // ── Core ─────────────────────────────────────────────────────
  account,              // Smart Account address (Privy) OR MetaMask EOA
  isConnected,          // boolean — any wallet authenticated
  provider,             // ethers.BrowserProvider — for reads
  signer,               // ethers.Signer — EOA signer (MetaMask or Privy embedded)

  // ── V2 Smart Account ─────────────────────────────────────────
  smartAccountClient,   // Permissionless client — null for MetaMask users
  smartAccountAddress,  // Smart Account address — null for MetaMask users
  isSmartAccountReady,  // boolean — SA initialized and ready
  isSmartAccountUser,   // boolean — true if Privy social login (not MetaMask)

  // ── EOA Access ───────────────────────────────────────────────
  privyUserAddress,     // Raw Privy EOA address — always use for faucet routing
                        // Same as account for MetaMask users

  // ── Wallet Actions ───────────────────────────────────────────
  connectWallet,        // Opens Privy modal (Google/Email/MetaMask)
  disconnectWallet,     // Logs out
  formatAddress,        // Shortens address: 0x1234...5678
} = useWeb3();
```

---

## 7. Debugging POL Balance Issues

### Check 1: Where is the POL?

```javascript
// In browser console after connecting:
const { provider, account, privyUserAddress } = /* useWeb3 values */;

// Smart Account balance (the tipping wallet)
const saBalance = await provider.getBalance(account);
console.log('Smart Account POL:', ethers.formatEther(saBalance));

// EOA balance (where faucet sends)
if (privyUserAddress !== account) {
  const eoaBalance = await provider.getBalance(privyUserAddress);
  console.log('EOA POL:', ethers.formatEther(eoaBalance));
}
```

### Check 2: Was the faucet tx routed correctly?

Look for `[Onboarding] Welcome POL gift requested for EOA:` in console. If it shows the Smart Account address, the routing fix is not applied.

### Check 3: Was the tx confirmed?

Check the transaction hash on [OKLink Amoy Explorer](https://www.oklink.com/amoy). `status: 0x0` = reverted. `status: 0x1` = success.

### Check 4: Is the bridge card showing?

On `/wallet` page with a Privy account:
- If EOA balance > 0.005 → amber "Bridge to Smart Account" card should appear
- If both balances are 0 → blue "Request POL from faucet" CTA should appear

---

*Last Updated: May 30, 2026*
