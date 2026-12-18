> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# 🎨 DESIGN.md  
## Project: Socio3 – A Web3-Powered Social Media dApp  

### 🧩 Overview
**Socio3** is a decentralized social media platform inspired by Instagram — reimagined for Web3.  
It allows users to share posts, follow creators, tip in crypto, and truly **own** their digital content through blockchain-powered storage and smart contracts.

Socio3 merges the familiar feel of social networks with the transparency, security, and ownership benefits of decentralization.

---

## 🧱 1. System Architecture

### **Frontend**
- **Framework:** React (Vite)
- **Styling:** Tailwind CSS + Framer Motion
- **Web3 Library:** Ethers.js
- **Wallet Integration:** MetaMask / WalletConnect
- **Routing:** React Router DOM
- **Hosting:** Vercel or Firebase Hosting

### **Backend / Off-chain**
- **Server:** Node.js + Express.js (Deployed on Railway)
- **Database:** Firebase Firestore (real-time comments, notifications)
- **Cache:** Upstash Redis (7-day TTL for IPFS metadata)
- **Storage:** IPFS via Pinata (images and metadata JSON)
- **Security:** Faucet proxying with server-side master password
- **Authentication:** Wallet-based login (no passwords, no email)


### **Blockchain Layer**
- **Smart Contract Framework:** Hardhat
- **Language:** Solidity
- **Network:** Sepolia Testnet
- **Core Contracts:**
  1. `PostContract.sol` → stores post metadata (author, IPFS CID, timestamp)
  2. `SocialContract.sol` → handles follows, likes, tips, and ownership logic
- **Interaction:** via Ethers.js in React frontend

---

## 🎨 2. UI/UX Design

### **Design Principles**
- Minimal, responsive, and visually similar to Instagram’s clean aesthetic.  
- Dark-first interface with smooth transitions and gradients.  
- Framer Motion for micro-interactions (like button animations, modals).  
- Emphasis on wallet-based identity and decentralization transparency.  

---

## 🧭 3. User Flow

1. **Connect Wallet**
   - User connects via MetaMask or WalletConnect.
   - On first login, Socio3 creates a wallet-linked profile in Firestore.

2. **Create Post**
   - User uploads an image/video (stored on IPFS).
   - Backend creates metadata JSON and pins it to IPFS via Pinata.
   - The IPFS hash and wallet address are written to the blockchain.

3. **View Feed**
   - Feed data is fetched from **The Graph (GraphQL)** for speed.
   - Post metadata is fetched from **Backend /api/ipfs/:hash**.
   - Backend checks **Redis cache** (HIT returns in ~5ms).
   - Users can interact with posts in real-time.

4. **Interactions**
   - Like/Unlike → handled through SocialContract.
   - Comments → stored in Firestore (for speed).
   - Tip → sends ETH directly to creator via Ethers.js.

5. **Profile**
   - Displays wallet-based username, posts, tips earned, and follower count.

---

## 🖥️ 4. UI Screens

| Screen | Description |
|---------|--------------|
| **Home Feed** | Scrollable grid feed showing posts from followed creators. |
| **Explore** | Discover trending or most-tipped posts. |
| **Upload** | Form to upload image/video, caption, and publish. |
| **Profile** | User info, bio, avatar, posts grid, and stats. |
| **Post Details** | Post view with comments, tip option, and on-chain data. |
| **Wallet Page** | Wallet address, balance, NFTs, tips received. |

---

## 🧩 5. Components Overview

| Component | Purpose |
|------------|----------|
| `Navbar.jsx` | Navigation bar (Home, Explore, Upload, Profile, Wallet) |
| `PostCard.jsx` | Displays post image/video, caption, and like/tip actions |
| `UploadModal.jsx` | IPFS file upload + post creation interface |
| `ConnectWalletButton.jsx` | Handles MetaMask connection and address display |
| `TipModal.jsx` | Send ETH tips to creators |
| `ProfileHeader.jsx` | Displays wallet info and stats |
| `CommentSection.jsx` | Real-time comments (Firestore) |
| `Loader.jsx` | Universal loading animation |

---

## ⚙️ 6. Smart Contract Design

### **PostContract.sol**
Handles creation and retrieval of posts.

```solidity
struct Post {
    address author;
    string ipfsHash;
    uint256 timestamp;
}
````

Functions:

* `createPost(string memory ipfsHash)`
* `getPost(uint256 id)`
* `getAllPosts()`

### **SocialContract.sol**

Manages likes, follows, and tips.

```solidity
mapping(address => mapping(address => bool)) public following;
mapping(uint256 => uint256) public tips;
```

Functions:

* `followUser(address user)`
* `likePost(uint256 postId)`
* `tipPost(uint256 postId) payable`

---

## 💡 7. Color Palette & Design Language

The app is black and white. Depth comes from white at different opacities, not from accent colors.

| Element          | Tailwind classes                                         | Use                                      |
| ---------------- | -------------------------------------------------------- | ---------------------------------------- |
| Background       | `bg-black`                                               | Pages                                    |
| Surface          | `bg-white/5` + `border-white/10`                         | Cards, list rows, inputs                 |
| Selected         | `bg-white/10`–`bg-white/20` + `border-white/30`          | Selected chips, active tabs              |
| Text             | `text-white` / `text-white/60` / `text-white/40`         | Primary / secondary / hints              |
| Primary button   | `bg-white text-black hover:bg-white/90`                  | The one main action in a view            |
| Secondary button | `bg-white/10 border border-white/20 text-white`          | Other actions                            |
| Success          | `emerald-400` / `emerald-500`                            | Confirmations, incoming amounts          |
| Error            | `red-400` / `red-500`                                    | Errors                                   |

Sparks has no accent color of its own. Use the shared pieces:

* `components/Modal.jsx` for every modal (frame, Esc and outside-click close, stacking).
* `SparksIcon` / `SparksAmount` from `components/SparksAmount.jsx` for the bolt icon and Sparks amounts.
* `formatInr` / `sparksToInr` from `utils/sparks.js` for rupee values (100 Sparks = ₹50).

Font: **Inter** (body), **Sora** (modal titles and display headings)
Icons: **Lucide React**
Animations: **Framer Motion (fade-in, pop, hover effects)**

---

## 🔐 8. Security Considerations

* Verify wallet signatures for sensitive operations.
* Faucet master password stored in Backend `.env` (never exposed to frontend).
* IPFS metadata cached in Redis to prevent gateway rate-limiting.
* Rate-limit faucet requests per wallet address (24-hour TTL in Redis).
* Pin all IPFS uploads for permanence.

---

## 📱 9. Responsive Layout

| Device  | Layout                                                   |
| ------- | -------------------------------------------------------- |
| Mobile  | 1-column feed with bottom nav                            |
| Tablet  | 2-column feed layout                                     |
| Desktop | 3-column layout with sidebar for Explore & Notifications |

---

## 🚀 10. Future Enhancements

* DAO-based community moderation system.
* NFT minting for premium posts.
* AI-powered personalized feed.
* End-to-end encrypted wallet-to-wallet messaging.
* Lens Protocol integration for decentralized identity sync.

---

## 🧠 Summary

**Socio3** redefines social networking by combining:

* Familiar user experience (like Instagram)
* True content ownership (via IPFS + Ethereum)
* Instant interactions (via Firebase)
* Creator monetization (via tipping & NFTs)

Built for the next era of social media — transparent, decentralized, and user-owned.


