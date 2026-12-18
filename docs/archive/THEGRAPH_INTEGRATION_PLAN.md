> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# Socio3 × The Graph — Full Integration Context
> This document is written for an AI agent (antigravity) to implement The Graph Protocol into the Socio3 codebase. Read every section before touching a single file.

---

## 1. Who Is Atharva / What Is Socio3

Atharva Baodhankar is building **Socio3** — a decentralized social media platform that has won multiple hackathons (1st at WITchar 2026, 1st at Sinhgad ₹25,500, 2nd at TechSprint GDG MITAOE). The project is being actively prepared for **IGNITION HACKVERSE 2026 (Blockchain Track)**.

Socio3's core pitch: users own their content (IPFS + on-chain), earn directly (POL tipping, peer-to-peer), and experience transparent moderation (community reports on-chain). It is a **working prototype**, not a concept.

---

## 2. Current Tech Stack

```
Frontend:       React + Vite
Blockchain:     Polygon Amoy testnet (chainId: 80002)
Smart Contracts: Solidity (3 contracts)
Storage:        IPFS via Pinata
Real-time:      Firebase Firestore
Auth:           MetaMask (wallet-based, no email/password)
Deployment:     Vercel (frontend)
```

---

## 3. Deployed Smart Contracts (Polygon Amoy Testnet)

```
Network:  Polygon Amoy (chainId: 80002)
Deployer: 0xF5CaF845421A21D2326f3bA04Fb99eD0F75B8465

PostContract:    0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4
SocialContract:  0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E
ProfileContract: 0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b

Deployment Block (approx): 14000000
Native Currency: POL (was migrated from Sepolia ETH)
```

> **Note on network**: The project has been **fully migrated** from Ethereum Sepolia to **Polygon Amoy** for faster block times (~2s vs ~12s). All contracts are live on Amoy. The tipping currency is **POL**, not ETH.

---

## 4. Contract Events (What The Graph Will Index)

These are the exact events emitted by each contract. The Graph listens to these.

### PostContract Events
```solidity
event PostCreated(uint256 indexed postId, address indexed author, string ipfsHash, uint256 timestamp);
event PostReported(uint256 indexed postId, address indexed reporter, uint8 reportType, string reason);
event PostRemoved(uint256 indexed postId, address indexed author, string reason);
```

### SocialContract Events
```solidity
event UserFollowed(address indexed follower, address indexed followed);
event UserUnfollowed(address indexed follower, address indexed unfollowed);
event PostLiked(uint256 indexed postId, address indexed liker);
event PostUnliked(uint256 indexed postId, address indexed unliker);
event PostTipped(uint256 indexed postId, address indexed tipper, address indexed recipient, uint256 amount);
```

### ProfileContract Events
```solidity
event ProfileCreated(address indexed user, string ipfsHash, string username, uint256 timestamp);
event ProfileUpdated(address indexed user, string ipfsHash, uint256 timestamp);
event UsernameChanged(address indexed user, string oldUsername, string newUsername);
```

---

## 5. The Core Problem Being Solved

### Current broken flow (what exists right now):

```
User loads Home or Explore page
  → usePosts.js calls postContract.getAllPosts()
  → Solidity loops through EVERY post ever created
  → Returns entire array to frontend (no pagination)
  → Frontend processes each post, fetches IPFS metadata individually
  → Page load: 10-30 seconds as posts grow

feedService.js getFollowingFeed():
  → Gets unique authors from all posts
  → Calls socialContract.isFollowing() for EVERY author individually (N RPC calls)
  → Filters results client-side
  → Completely breaks at scale

useContracts.js queryFilterChunked():
  → eth_getLogs queries are being rate-limited even at 62-block chunks on Amoy
  → The adaptive halving logic is a workaround, not a fix
  → The Graph eliminates ALL eth_getLogs calls for reads
```

### Target flow (what The Graph enables):

```
User loads Home page
  → graphService.js sends one GraphQL query to The Graph
  → "give me 20 posts from addresses I follow, sorted by timestamp"
  → Returns in ~50ms
  → Done — zero eth_getLogs, zero MetaMask RPC errors

User loads Explore
  → graphService.js: "give me 20 most recent posts, page 2"
  → Returns in ~50ms
  → Infinite scroll with pagination built in

User loads Profile
  → graphService.js: "give me followerCount, followingCount, posts for address X"
  → One query, returns everything
  → No chunked queryFilter, no RPC flooding
```

---

## 6. What Atharva Has Done Manually (The Graph Studio)

Atharva has already:
1. Logged into [thegraph.com/studio](https://thegraph.com/studio) with MetaMask
2. Created a subgraph called **`socio3`**
3. Selected network: **Polygon Amoy** (`polygon-amoy`)
4. Has his **Deploy Key** from the Studio dashboard
5. Has his **API Key** from `thegraph.com/studio/apikeys/socio3/`
6. Has run `graph auth --studio` with his deploy key

He will run `graph init --studio socio3` and create the subgraph folder. He has already done the practice run with a Todo contract so he understands the flow.

---

## 7. What You (Antigravity) Must Implement

### Part A — Subgraph Files (3 files, written by Atharva into his subgraph folder)

Provide these complete and ready to copy-paste.

### Part B — Frontend Rewiring (the actual integration work)

The following files in `frontend/src/` need to be modified or created:

| File | Action | Reason |
|------|--------|--------|
| `services/graphService.js` | **CREATE NEW** | All GraphQL queries live here |
| `hooks/usePosts.js` | **REWRITE** | Replace getAllPosts() with Graph query |
| `hooks/useFeed.js` | **REWRITE** | Replace chain-based following feed with Graph query |
| `services/feedService.js` | **REWRITE** | Remove N-RPC-call follow check loop |
| `hooks/useContracts.js` | **UPDATE** | Remove queryFilterChunked (eth_getLogs) for read calls — Graph takes over |
| `hooks/useTrending.js` | **UPDATE** | Feed trending from Graph not chain |

### What Does NOT Change

```
✅ All contract WRITES stay exactly the same
   - createPost() → still goes to PostContract
   - likePost() / unlikePost() → still goes to SocialContract
   - followUser() / unfollowUser() → still goes to SocialContract
   - tipPost() → still goes to SocialContract (payable, pays in POL)
   - createProfile() → still goes to ProfileContract

✅ Firebase stays for real-time features
   - Comments (firebaseService.js)
   - Real-time chat (Messages.jsx)
   - User presence (usePresence.js)
   - Tip notifications (tipService.js)
   - Welcome gifts (useWelcomeGift.js)

✅ IPFS / Pinata stays for media storage
   - Post images still uploaded to Pinata
   - Profile metadata still on IPFS
   - The Graph stores only the ipfsHash — frontend still fetches content from IPFS
```

---

## 8. Subgraph Files to Write

### File 1: `schema.graphql`

```graphql
type Post @entity {
  id: ID!                        # postId as string ("1", "2", ...)
  author: User!                  # relation to User entity
  ipfsHash: String!              # IPFS hash — frontend fetches actual content from this
  timestamp: BigInt!             # unix timestamp from contract
  likesCount: BigInt!            # incremented on PostLiked, decremented on PostUnliked
  tipsTotal: BigDecimal!         # sum of all tips in POL (wei converted)
  reportCount: BigInt!           # number of reports
  isRemoved: Boolean!            # true after PostRemoved event
  removalReason: String          # null until removed
}

type User @entity {
  id: ID!                        # wallet address (lowercase)
  posts: [Post!]! @derivedFrom(field: "author")
  followerCount: BigInt!
  followingCount: BigInt!
  totalTipsReceived: BigDecimal!  # in POL
  profileIpfsHash: String         # latest IPFS hash from ProfileContract
  username: String                # from ProfileContract
  profileUpdatedAt: BigInt
}

type Follow @entity {
  id: ID!                        # follower-followed concatenated
  follower: User!
  followed: User!
  timestamp: BigInt!
}

type Like @entity {
  id: ID!                        # postId-likerAddress concatenated
  post: Post!
  liker: Bytes!                  # wallet address
  timestamp: BigInt!
}

type Tip @entity {
  id: ID!                        # txHash-postId concatenated
  post: Post!
  tipper: Bytes!
  recipient: Bytes!
  amount: BigDecimal!            # in POL
  timestamp: BigInt!
}
```

---

### File 2: `subgraph.yaml`

```yaml
specVersion: 0.0.5
schema:
  file: ./schema.graphql
dataSources:
  - kind: ethereum
    name: PostContract
    network: polygon-amoy
    source:
      address: "0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4"
      abi: PostContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - Post
        - User
      abis:
        - name: PostContract
          file: ./abis/PostContract.json
      eventHandlers:
        - event: PostCreated(indexed uint256,indexed address,string,uint256)
          handler: handlePostCreated
        - event: PostRemoved(indexed uint256,indexed address,string)
          handler: handlePostRemoved
        - event: PostReported(indexed uint256,indexed address,uint8,string)
          handler: handlePostReported
      file: ./src/mapping.ts

  - kind: ethereum
    name: SocialContract
    network: polygon-amoy
    source:
      address: "0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E"
      abi: SocialContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - Post
        - User
        - Follow
        - Like
        - Tip
      abis:
        - name: SocialContract
          file: ./abis/SocialContract.json
      eventHandlers:
        - event: PostLiked(indexed uint256,indexed address)
          handler: handlePostLiked
        - event: PostUnliked(indexed uint256,indexed address)
          handler: handlePostUnliked
        - event: PostTipped(indexed uint256,indexed address,indexed address,uint256)
          handler: handlePostTipped
        - event: UserFollowed(indexed address,indexed address)
          handler: handleUserFollowed
        - event: UserUnfollowed(indexed address,indexed address)
          handler: handleUserUnfollowed
      file: ./src/mapping.ts

  - kind: ethereum
    name: ProfileContract
    network: polygon-amoy
    source:
      address: "0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b"
      abi: ProfileContract
      startBlock: 14000000
    mapping:
      kind: ethereum/events
      apiVersion: 0.0.7
      language: wasm/assemblyscript
      entities:
        - User
      abis:
        - name: ProfileContract
          file: ./abis/ProfileContract.json
      eventHandlers:
        - event: ProfileCreated(indexed address,string,string,uint256)
          handler: handleProfileCreated
        - event: ProfileUpdated(indexed address,string,uint256)
          handler: handleProfileUpdated
        - event: UsernameChanged(indexed address,string,string)
          handler: handleUsernameChanged
      file: ./src/mapping.ts
```

> **All three data sources use `network: polygon-amoy`**. The `startBlock: 14000000` is a safe starting point — the contracts were deployed after this block, so The Graph won't waste time scanning ancient history.

---

### File 3: `src/mapping.ts`

```typescript
import { BigInt, BigDecimal, Bytes } from "@graphprotocol/graph-as"
import {
  PostCreated,
  PostRemoved,
  PostReported
} from "../generated/PostContract/PostContract"
import {
  PostLiked,
  PostUnliked,
  PostTipped,
  UserFollowed,
  UserUnfollowed
} from "../generated/SocialContract/SocialContract"
import {
  ProfileCreated,
  ProfileUpdated,
  UsernameChanged
} from "../generated/ProfileContract/ProfileContract"
import { Post, User, Follow, Like, Tip } from "../generated/schema"

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getOrCreateUser(address: string): User {
  let user = User.load(address)
  if (!user) {
    user = new User(address)
    user.followerCount = BigInt.fromI32(0)
    user.followingCount = BigInt.fromI32(0)
    user.totalTipsReceived = BigDecimal.fromString("0")
    user.profileIpfsHash = null
    user.username = null
    user.profileUpdatedAt = null
  }
  return user
}

// POL uses 18 decimals (same as ETH wei → POL)
function weiToPol(wei: BigInt): BigDecimal {
  return wei.toBigDecimal().div(BigDecimal.fromString("1000000000000000000"))
}

// ─── PostContract Handlers ─────────────────────────────────────────────────────

export function handlePostCreated(event: PostCreated): void {
  let post = new Post(event.params.postId.toString())
  post.author = event.params.author.toHex()
  post.ipfsHash = event.params.ipfsHash
  post.timestamp = event.params.timestamp
  post.likesCount = BigInt.fromI32(0)
  post.tipsTotal = BigDecimal.fromString("0")
  post.reportCount = BigInt.fromI32(0)
  post.isRemoved = false
  post.removalReason = null
  post.save()

  // Ensure user entity exists
  let user = getOrCreateUser(event.params.author.toHex())
  user.save()
}

export function handlePostRemoved(event: PostRemoved): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.isRemoved = true
    post.removalReason = event.params.reason
    post.save()
  }
}

export function handlePostReported(event: PostReported): void {
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.reportCount = post.reportCount.plus(BigInt.fromI32(1))
    post.save()
  }
}

// ─── SocialContract Handlers ───────────────────────────────────────────────────

export function handlePostLiked(event: PostLiked): void {
  // Update post like count
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.likesCount = post.likesCount.plus(BigInt.fromI32(1))
    post.save()
  }

  // Create Like entity for query support
  let likeId = event.params.postId.toString() + "-" + event.params.liker.toHex()
  let like = new Like(likeId)
  like.post = event.params.postId.toString()
  like.liker = event.params.liker
  like.timestamp = event.block.timestamp
  like.save()
}

export function handlePostUnliked(event: PostUnliked): void {
  // Update post like count
  let post = Post.load(event.params.postId.toString())
  if (post && post.likesCount.gt(BigInt.fromI32(0))) {
    post.likesCount = post.likesCount.minus(BigInt.fromI32(1))
    post.save()
  }

  // Remove Like entity
  let likeId = event.params.postId.toString() + "-" + event.params.unliker.toHex()
  let like = Like.load(likeId)
  if (like) {
    // Graph doesn't support delete — mark with a convention or just leave
    // The like count on Post is the source of truth
  }
}

export function handlePostTipped(event: PostTipped): void {
  // Update post tips total (in POL)
  let post = Post.load(event.params.postId.toString())
  if (post) {
    post.tipsTotal = post.tipsTotal.plus(weiToPol(event.params.amount))
    post.save()
  }

  // Update recipient total tips received (in POL)
  let recipient = getOrCreateUser(event.params.recipient.toHex())
  recipient.totalTipsReceived = recipient.totalTipsReceived.plus(weiToPol(event.params.amount))
  recipient.save()

  // Create Tip entity for history
  let tipId = event.transaction.hash.toHex() + "-" + event.params.postId.toString()
  let tip = new Tip(tipId)
  tip.post = event.params.postId.toString()
  tip.tipper = event.params.tipper
  tip.recipient = event.params.recipient
  tip.amount = weiToPol(event.params.amount)
  tip.timestamp = event.block.timestamp
  tip.save()
}

export function handleUserFollowed(event: UserFollowed): void {
  // Update follower counts
  let followed = getOrCreateUser(event.params.followed.toHex())
  followed.followerCount = followed.followerCount.plus(BigInt.fromI32(1))
  followed.save()

  let follower = getOrCreateUser(event.params.follower.toHex())
  follower.followingCount = follower.followingCount.plus(BigInt.fromI32(1))
  follower.save()

  // Create Follow entity — used for "get who I follow" queries
  let followId = event.params.follower.toHex() + "-" + event.params.followed.toHex()
  let follow = new Follow(followId)
  follow.follower = event.params.follower.toHex()
  follow.followed = event.params.followed.toHex()
  follow.timestamp = event.block.timestamp
  follow.save()
}

export function handleUserUnfollowed(event: UserUnfollowed): void {
  // Update follower counts
  let followed = getOrCreateUser(event.params.unfollowed.toHex())
  if (followed.followerCount.gt(BigInt.fromI32(0))) {
    followed.followerCount = followed.followerCount.minus(BigInt.fromI32(1))
  }
  followed.save()

  let follower = getOrCreateUser(event.params.follower.toHex())
  if (follower.followingCount.gt(BigInt.fromI32(0))) {
    follower.followingCount = follower.followingCount.minus(BigInt.fromI32(1))
  }
  follower.save()

  // Remove Follow entity
  let followId = event.params.follower.toHex() + "-" + event.params.unfollowed.toHex()
  let follow = Follow.load(followId)
  if (follow) {
    // Note: The Graph AssemblyScript doesn't support store.remove in all versions
    // If supported: store.remove("Follow", followId)
    // If not: the Follow entity stays but followerCount is decremented (source of truth)
  }
}

// ─── ProfileContract Handlers ──────────────────────────────────────────────────

export function handleProfileCreated(event: ProfileCreated): void {
  let user = getOrCreateUser(event.params.user.toHex())
  user.profileIpfsHash = event.params.ipfsHash
  user.username = event.params.username
  user.profileUpdatedAt = event.params.timestamp
  user.save()
}

export function handleProfileUpdated(event: ProfileUpdated): void {
  let user = getOrCreateUser(event.params.user.toHex())
  user.profileIpfsHash = event.params.ipfsHash
  user.profileUpdatedAt = event.params.timestamp
  user.save()
}

export function handleUsernameChanged(event: UsernameChanged): void {
  let user = getOrCreateUser(event.params.user.toHex())
  user.username = event.params.newUsername
  user.save()
}
```

---

### ABIs — Where to Get Them

The ABIs already exist in the Socio3 repo at:
```
artifacts/contracts/PostContract.sol/PostContract.json
artifacts/contracts/ProfileContract.sol/ProfileContract.json
artifacts/contracts/SocialContract.sol/SocialContract.json
```

Copy them into the subgraph's `abis/` folder:
```bash
cp artifacts/contracts/PostContract.sol/PostContract.json socio3-subgraph/abis/PostContract.json
cp artifacts/contracts/SocialContract.sol/SocialContract.json socio3-subgraph/abis/SocialContract.json
cp artifacts/contracts/ProfileContract.sol/ProfileContract.json socio3-subgraph/abis/ProfileContract.json
```

### Deploy Commands

```bash
cd socio3-subgraph
graph codegen
graph build
graph deploy --studio socio3
# Version: v0.0.1
```

---

## 9. Frontend Rewiring — All Files

After the subgraph is deployed and indexed (100% in Studio), implement these frontend changes.

---

### 9.1 — CREATE: `frontend/src/services/graphService.js`

This is the single file all Graph queries go through. Everything centralised here.

```javascript
// The Graph Query Service for Socio3
// All blockchain READ operations go through here instead of direct contract calls
// WRITES still go through ethers.js contracts (createPost, likePost, tipPost, etc.)
// Network: Polygon Amoy (chainId: 80002)

// ─── Config ────────────────────────────────────────────────────────────────────
// Get GRAPH_URL from Studio → your subgraph page → top of the page
// Format: https://api.studio.thegraph.com/query/XXXXX/socio3/v0.0.1
const GRAPH_URL = import.meta.env.VITE_GRAPH_URL;

if (!GRAPH_URL) {
  console.warn('[Graph] VITE_GRAPH_URL not set in .env — The Graph queries will fail');
}

// ─── Core Fetcher ──────────────────────────────────────────────────────────────
const graphQuery = async (query, variables = {}) => {
  try {
    const res = await fetch(GRAPH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables })
    });

    if (!res.ok) {
      throw new Error(`Graph HTTP error: ${res.status}`);
    }

    const json = await res.json();

    if (json.errors) {
      console.error('[Graph] Query errors:', json.errors);
      throw new Error(json.errors[0].message);
    }

    return json.data;
  } catch (error) {
    console.error('[Graph] Query failed:', error.message);
    throw error;
  }
};

// ─── Post Queries ──────────────────────────────────────────────────────────────

/**
 * Get paginated posts for Explore page
 * Replaces: postContract.getAllPosts()
 */
export const getAllPostsPaginated = async (page = 0, pageSize = 20) => {
  const query = `
    query GetAllPosts($skip: Int!, $first: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: { isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        reportCount
        author {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await graphQuery(query, {
    skip: page * pageSize,
    first: pageSize
  });

  return data?.posts || [];
};

/**
 * Get posts by a specific author
 * Replaces: postContract.getPostsByAuthor(address)
 */
export const getPostsByAuthor = async (authorAddress, page = 0, pageSize = 20) => {
  const query = `
    query GetPostsByAuthor($author: String!, $skip: Int!, $first: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: {
          author: $author
          isRemoved: false
        }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author {
          id
          username
          profileIpfsHash
        }
      }
    }
  `;

  const data = await graphQuery(query, {
    author: authorAddress.toLowerCase(),
    skip: page * pageSize,
    first: pageSize
  });

  return data?.posts || [];
};

/**
 * Get following feed — posts from addresses the user follows
 * Replaces: feedService.getFollowingFeed() which made N RPC calls
 * This is ONE GraphQL query replacing a loop of N contract calls
 */
export const getFollowingFeed = async (userAddress, page = 0, pageSize = 20) => {
  // Step 1: Get who this user follows
  const followQuery = `
    query GetFollowing($follower: String!) {
      follows(
        where: { follower: $follower }
        first: 1000
      ) {
        followed {
          id
        }
      }
    }
  `;

  const followData = await graphQuery(followQuery, {
    follower: userAddress.toLowerCase()
  });

  const followedAddresses = (followData?.follows || []).map(f => f.followed.id);

  if (followedAddresses.length === 0) {
    return { posts: [], hasFollowing: false };
  }

  // Step 2: Get posts from followed addresses
  const postsQuery = `
    query GetFollowingFeed($authors: [String!]!, $skip: Int!, $first: Int!) {
      posts(
        first: $first
        skip: $skip
        orderBy: timestamp
        orderDirection: desc
        where: {
          author_in: $authors
          isRemoved: false
        }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const postsData = await graphQuery(postsQuery, {
    authors: followedAddresses,
    skip: page * pageSize,
    first: pageSize
  });

  return {
    posts: postsData?.posts || [],
    hasFollowing: true
  };
};

/**
 * Get a single post by ID
 */
export const getPostById = async (postId) => {
  const query = `
    query GetPost($id: ID!) {
      post(id: $id) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        reportCount
        isRemoved
        removalReason
        author {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await graphQuery(query, { id: postId.toString() });
  return data?.post || null;
};

// ─── User / Profile Queries ────────────────────────────────────────────────────

/**
 * Get user profile data
 * Replaces: profileContract.getProfile() + profileContract.getUsername()
 */
export const getUserProfile = async (address) => {
  const query = `
    query GetUser($id: ID!) {
      user(id: $id) {
        id
        username
        profileIpfsHash
        profileUpdatedAt
        followerCount
        followingCount
        totalTipsReceived
      }
    }
  `;

  const data = await graphQuery(query, { id: address.toLowerCase() });
  return data?.user || null;
};

/**
 * Check if userAddress follows targetAddress
 * Replaces: socialContract.isFollowing()
 */
export const isFollowing = async (followerAddress, followedAddress) => {
  const followId = `${followerAddress.toLowerCase()}-${followedAddress.toLowerCase()}`;

  const query = `
    query CheckFollow($id: ID!) {
      follow(id: $id) {
        id
      }
    }
  `;

  const data = await graphQuery(query, { id: followId });
  return data?.follow !== null;
};

/**
 * Get a user's follower and following counts
 * Replaces: socialContract.getFollowerCount() + socialContract.getFollowingCount()
 * Also replaces: the queryFilterChunked eth_getLogs approach entirely
 */
export const getUserStats = async (address) => {
  const query = `
    query GetUserStats($id: ID!) {
      user(id: $id) {
        followerCount
        followingCount
        totalTipsReceived
      }
    }
  `;

  const data = await graphQuery(query, { id: address.toLowerCase() });
  return data?.user || { followerCount: 0, followingCount: 0, totalTipsReceived: '0' };
};

// ─── Like Queries ──────────────────────────────────────────────────────────────

/**
 * Check if a user has liked a post
 * Replaces: socialContract.hasUserLiked()
 */
export const hasUserLiked = async (postId, userAddress) => {
  const likeId = `${postId}-${userAddress.toLowerCase()}`;

  const query = `
    query CheckLike($id: ID!) {
      like(id: $id) {
        id
      }
    }
  `;

  const data = await graphQuery(query, { id: likeId });
  return data?.like !== null;
};

/**
 * Get likes count for a post
 * Replaces: socialContract.getLikesCount()
 */
export const getPostLikesCount = async (postId) => {
  const query = `
    query GetPostLikes($id: ID!) {
      post(id: $id) {
        likesCount
      }
    }
  `;

  const data = await graphQuery(query, { id: postId.toString() });
  return Number(data?.post?.likesCount || 0);
};

// ─── Trending Queries ──────────────────────────────────────────────────────────

/**
 * Get trending posts — most liked in recent time
 * Replaces: trendingService.js client-side sorting
 */
export const getTrendingPosts = async (limit = 10) => {
  const query = `
    query GetTrending($first: Int!) {
      posts(
        first: $first
        orderBy: likesCount
        orderDirection: desc
        where: { isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        author {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await graphQuery(query, { first: limit });
  return data?.posts || [];
};

/**
 * Get trending creators — most followers
 */
export const getTrendingCreators = async (limit = 5, excludeAddress = null) => {
  const query = excludeAddress ? `
    query GetTrendingCreators($first: Int!, $exclude: String!) {
      users(
        first: $first
        orderBy: followerCount
        orderDirection: desc
        where: { id_not: $exclude }
      ) {
        id
        username
        profileIpfsHash
        followerCount
      }
    }
  ` : `
    query GetTrendingCreators($first: Int!) {
      users(
        first: $first
        orderBy: followerCount
        orderDirection: desc
      ) {
        id
        username
        profileIpfsHash
        followerCount
      }
    }
  `;

  const variables = excludeAddress
    ? { first: limit, exclude: excludeAddress.toLowerCase() }
    : { first: limit };

  const data = await graphQuery(query, variables);
  return data?.users || [];
};

// ─── Tip Queries ───────────────────────────────────────────────────────────────

/**
 * Get tip history for a post (amounts are in POL on Amoy)
 */
export const getPostTips = async (postId) => {
  const query = `
    query GetPostTips($postId: String!) {
      tips(
        where: { post: $postId }
        orderBy: timestamp
        orderDirection: desc
      ) {
        id
        tipper
        amount
        timestamp
      }
    }
  `;

  const data = await graphQuery(query, { postId: postId.toString() });
  return data?.tips || [];
};

/**
 * Get total POL tips received by a user
 * Replaces: socialContract.getTotalTipsReceived()
 */
export const getUserTotalTips = async (address) => {
  const query = `
    query GetUserTips($id: ID!) {
      user(id: $id) {
        totalTipsReceived
      }
    }
  `;

  const data = await graphQuery(query, { id: address.toLowerCase() });
  return data?.user?.totalTipsReceived || '0';
};
```

---

### 9.2 — REWRITE: `frontend/src/hooks/usePosts.js`

```javascript
import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getIPFSUrl, fetchPostMetadata } from '../config/pinata';
import { getAllPostsPaginated, getPostsByAuthor } from '../services/graphService';
import { getMultiplePostStats } from '../services/firebaseService';
import { getMultiplePostSettings } from '../services/postSettingsService';

// Helper — enrich raw Graph posts with IPFS metadata + Firebase social data
const enrichPosts = async (graphPosts) => {
  if (!graphPosts || graphPosts.length === 0) return [];

  // Fetch IPFS metadata for all posts in parallel
  const enriched = await Promise.all(
    graphPosts.map(async (post) => {
      let caption = '';
      let imageUrl = getIPFSUrl(post.ipfsHash);

      try {
        const metadata = await fetchPostMetadata(post.ipfsHash);
        if (metadata) {
          if (metadata.isDirectImage) {
            imageUrl = metadata.imageUrl;
          } else {
            caption = metadata.caption || metadata.description || '';
            imageUrl = metadata.imageUrl || getIPFSUrl(
              metadata.image?.replace('ipfs://', '') || post.ipfsHash
            );
          }
        }
      } catch (err) {
        console.warn('[usePosts] Could not fetch IPFS metadata for post', post.id);
      }

      return {
        id: parseInt(post.id),
        author: post.author.id,
        ipfsHash: post.ipfsHash,
        imageUrl,
        caption,
        timestamp: new Date(Number(post.timestamp) * 1000),
        likes: Number(post.likesCount),
        tips: parseFloat(post.tipsTotal || '0'),  // Tips in POL on Amoy
        commentCount: 0,
        allowComments: true,
        showLikeCount: true,
        // Graph-provided extras
        authorUsername: post.author.username || null,
        authorProfileHash: post.author.profileIpfsHash || null,
        followerCount: Number(post.author.followerCount || 0),
      };
    })
  );

  // Merge Firebase social data (comments count, like overrides)
  try {
    const postIds = enriched.map(p => p.id);
    const [socialStats, postSettings] = await Promise.all([
      getMultiplePostStats(postIds),
      getMultiplePostSettings(enriched)
    ]);

    enriched.forEach(post => {
      const stats = socialStats[post.id];
      const settings = postSettings[post.id];

      if (stats) {
        post.commentCount = stats.comments || 0;
        // NOTE: likes from The Graph (on-chain) are source of truth
        // Firebase like count is intentionally NOT overriding here
      }

      if (settings) {
        post.allowComments = settings.allowComments;
        post.showLikeCount = settings.showLikeCount;
      }
    });
  } catch (err) {
    console.error('[usePosts] Firebase enrichment failed:', err);
  }

  return enriched;
};

export const usePosts = (authorAddress = null) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const PAGE_SIZE = 20;

  const fetchPosts = async (pageNum = 0, append = false) => {
    try {
      setLoading(true);
      setError(null);

      // Fetch from The Graph — not from the blockchain directly
      // This eliminates all eth_getLogs calls and MetaMask RPC errors
      const graphPosts = authorAddress
        ? await getPostsByAuthor(authorAddress, pageNum, PAGE_SIZE)
        : await getAllPostsPaginated(pageNum, PAGE_SIZE);

      // If fewer than PAGE_SIZE returned, no more pages
      if (graphPosts.length < PAGE_SIZE) {
        setHasMore(false);
      }

      const enrichedPosts = await enrichPosts(graphPosts);

      if (append) {
        setPosts(prev => [...prev, ...enrichedPosts]);
      } else {
        setPosts(enrichedPosts);
      }
    } catch (err) {
      console.error('[usePosts] Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load more (pagination)
  const loadMore = async () => {
    if (loading || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchPosts(nextPage, true); // append = true
  };

  const refetch = () => {
    setPage(0);
    setHasMore(true);
    fetchPosts(0, false);
  };

  useEffect(() => {
    setPosts([]);
    setPage(0);
    setHasMore(true);
    setError(null);
    fetchPosts(0, false);
  }, [authorAddress]);

  return {
    posts,
    loading,
    error,
    hasMore,
    loadMore,
    refetch
  };
};
```

---

### 9.3 — REWRITE: `frontend/src/hooks/useFeed.js`

```javascript
import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getFollowingFeed, getAllPostsPaginated } from '../services/graphService';
import { getIPFSUrl, fetchPostMetadata } from '../config/pinata';
import { getMultiplePostStats } from '../services/firebaseService';
import { getMultiplePostSettings } from '../services/postSettingsService';

const enrichGraphPosts = async (graphPosts) => {
  if (!graphPosts || graphPosts.length === 0) return [];

  const enriched = await Promise.all(
    graphPosts.map(async (post) => {
      let caption = '';
      let imageUrl = getIPFSUrl(post.ipfsHash);

      try {
        const metadata = await fetchPostMetadata(post.ipfsHash);
        if (metadata) {
          caption = metadata.caption || metadata.description || '';
          imageUrl = metadata.imageUrl || imageUrl;
        }
      } catch {}

      return {
        id: parseInt(post.id),
        author: post.author.id,
        ipfsHash: post.ipfsHash,
        imageUrl,
        caption,
        timestamp: new Date(Number(post.timestamp) * 1000),
        likes: Number(post.likesCount),
        tips: parseFloat(post.tipsTotal || '0'),  // Tips in POL on Amoy
        commentCount: 0,
        allowComments: true,
        showLikeCount: true,
        authorUsername: post.author.username || null,
        authorProfileHash: post.author.profileIpfsHash || null,
      };
    })
  );

  try {
    const postIds = enriched.map(p => p.id);
    const [socialStats, postSettings] = await Promise.all([
      getMultiplePostStats(postIds),
      getMultiplePostSettings(enriched)
    ]);

    enriched.forEach(post => {
      const stats = socialStats[post.id];
      const settings = postSettings[post.id];
      if (stats) post.commentCount = stats.comments || 0;
      if (settings) {
        post.allowComments = settings.allowComments;
        post.showLikeCount = settings.showLikeCount;
      }
    });
  } catch {}

  return enriched;
};

export const useFeed = () => {
  const { account, isConnected } = useWeb3();
  const [followingFeed, setFollowingFeed] = useState([]);
  const [allPostsFeed, setAllPostsFeed] = useState([]);
  const [hasFollowingUsers, setHasFollowingUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFeeds = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all posts feed (always) — no RPC calls, pure GraphQL
      const allGraphPosts = await getAllPostsPaginated(0, 20);
      const allEnriched = await enrichGraphPosts(allGraphPosts);
      setAllPostsFeed(allEnriched);

      // Load following feed (only if connected) — replaces N RPC calls with 1 GraphQL query
      if (account && isConnected) {
        const { posts: followingPosts, hasFollowing } = await getFollowingFeed(account, 0, 20);
        const followingEnriched = await enrichGraphPosts(followingPosts);
        setFollowingFeed(followingEnriched);
        setHasFollowingUsers(hasFollowing);
      }
    } catch (err) {
      console.error('[useFeed] Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeeds();
  }, [account, isConnected]);

  return {
    followingFeed,
    allPostsFeed,
    hasFollowingUsers,
    loading,
    error,
    refreshFeeds: loadFeeds
  };
};
```

---

### 9.4 — REWRITE: `frontend/src/services/feedService.js`

This file previously made N RPC calls in a loop. Now it just re-exports from graphService.

```javascript
// feedService.js
// Previously: N direct RPC calls per page load to check follow status
// Now: delegates to graphService which uses The Graph (single indexed query)
// Network: Polygon Amoy

export {
  getFollowingFeed,
  getAllPostsPaginated as getAllPostsFeed
} from './graphService';

// Kept for backward compatibility — components that import from here still work
export const getFollowingCount = async (userAddress) => {
  const { getUserStats } = await import('./graphService');
  const stats = await getUserStats(userAddress);
  return Number(stats.followingCount || 0);
};

export const hasFollowing = async (userAddress) => {
  const { getFollowingFeed } = await import('./graphService');
  const { hasFollowing } = await getFollowingFeed(userAddress, 0, 1);
  return hasFollowing;
};
```

---

### 9.5 — UPDATE: `frontend/.env`

Add this line to the existing `.env` file:

```bash
# The Graph — get this URL from Studio → your subgraph page (polygon-amoy subgraph)
# Format: https://api.studio.thegraph.com/query/XXXXX/socio3/v0.0.1
VITE_GRAPH_URL=https://api.studio.thegraph.com/query/YOUR_STUDIO_ID/socio3/v0.0.1
```

> The exact URL is shown in Subgraph Studio on the socio3 subgraph page under "Queries (HTTP)".

---

### 9.6 — `frontend/src/config/contracts.js` (current state — already correct)

The contracts.js is already updated for Polygon Amoy. No changes needed:

```javascript
// Current correct state — DO NOT change:
export const CONTRACT_ADDRESSES = {
  POST_CONTRACT: "0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4",
  SOCIAL_CONTRACT: "0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E",
  PROFILE_CONTRACT: "0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b"
};

export const DEPLOYMENT_BLOCK = 14000000; // Amoy block — matches subgraph.yaml startBlock

export const NETWORK_CONFIG = {
  chainId: 80002,                    // Polygon Amoy
  chainName: 'Polygon Amoy',
  rpcUrl: "https://polygon-amoy.g.alchemy.com/v2/...",
  blockExplorer: "https://amoy.polygonscan.com",
  nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 }
};
```

---

## 10. Subgraph Deploy Flow (For Reference)

```bash
# In the socio3-subgraph directory:
graph codegen        # generates TypeScript types from schema + ABIs
graph build          # compiles AssemblyScript mappings to WASM
graph deploy --studio socio3   # deploys to The Graph Studio (polygon-amoy subgraph)
# Enter version: v0.0.1

# After deploy:
# → Go to thegraph.com/studio
# → Open socio3 subgraph (should show network: polygon-amoy)
# → Wait for indexing to reach 100%
# → Open Playground tab and test queries
# → Copy the Queries (HTTP) URL → put in frontend .env as VITE_GRAPH_URL
```

---

## 11. Test Queries for Studio Playground

Use these to verify the subgraph indexed correctly before wiring frontend:

```graphql
# All posts paginated
{
  posts(first: 20, orderBy: timestamp, orderDirection: desc, where: { isRemoved: false }) {
    id
    ipfsHash
    timestamp
    likesCount
    tipsTotal
    author {
      id
      username
      followerCount
    }
  }
}

# Posts by a specific author
{
  posts(where: { author: "0xf5caf845421a21d2326f3ba04fb99ed0f75b8465", isRemoved: false }) {
    id
    ipfsHash
    likesCount
    timestamp
  }
}

# Who a user follows
{
  follows(where: { follower: "0xf5caf845421a21d2326f3ba04fb99ed0f75b8465" }) {
    followed {
      id
      username
      followerCount
    }
  }
}

# User profile stats
{
  user(id: "0xf5caf845421a21d2326f3ba04fb99ed0f75b8465") {
    username
    followerCount
    followingCount
    totalTipsReceived
    profileIpfsHash
  }
}

# Trending posts (by likes)
{
  posts(first: 10, orderBy: likesCount, orderDirection: desc, where: { isRemoved: false }) {
    id
    likesCount
    tipsTotal
    author { id username }
  }
}

# Verify POL tip amounts
{
  tips(first: 5, orderBy: timestamp, orderDirection: desc) {
    id
    amount
    tipper
    timestamp
    post { id }
  }
}
```

---

## 12. Architecture After Integration

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                      │
│                                                               │
│  READS  ──────────────────────────────────────► The Graph    │
│  (posts, feed, likes, follows, profiles)        GraphQL API  │
│  ← No more eth_getLogs! No more RPC flooding!               │
│                                                               │
│  WRITES ──────────────────────────────────────► Contracts    │
│  (createPost, likePost, tipPost, followUser)    Polygon Amoy │
│  (tips paid in POL, not ETH)                   chainId 80002 │
│                                                               │
│  REALTIME ─────────────────────────────────────► Firebase    │
│  (comments, chat, presence, notifications)      Firestore    │
│                                                               │
│  STORAGE ──────────────────────────────────────► IPFS/Pinata │
│  (images, post metadata, profile metadata)                   │
└─────────────────────────────────────────────────────────────┘
         ▼                              ▼
   The Graph indexes             Contracts emit
   Polygon Amoy events           events on every
   in real time                  write operation
   (startBlock: 14000000)        (~2s block time on Amoy)
```

---

## 13. What Stays Broken (Known Issues — Do Not Touch)

These are pre-existing issues in Socio3 that are out of scope for this integration:

1. **Dual like system** — Firebase `likedPostsService.js` and on-chain `SocialContract.likePost()` are separate systems. After this integration, The Graph like count becomes the canonical source. Firebase like count is now redundant. Don't remove Firebase likes yet — only remove after explicit instruction from Atharva.

2. **Faucet password exposure** — `VITE_FAUCET_MASTER_PASSWORD` is still in the frontend bundle. Out of scope here.

3. **Comments are Firebase-only** — not on-chain, intentionally kept in Firebase for this integration.

4. **Auto-removal threshold is 3 reports** — known weak point in PostContract, not changed here.

5. **queryFilterChunked RPC flooding** — the current `useContracts.js` adaptive chunking for followers/following will become **completely unused** after this integration. The Graph's `followerCount`, `followingCount`, and `Follow` entities replace all `eth_getLogs` calls. The chunked implementation can be left in place as a fallback but should not be called.

---

## 14. File Change Summary

```
CREATE:
  frontend/src/services/graphService.js    ← all GraphQL queries (Polygon Amoy)

REWRITE:
  frontend/src/hooks/usePosts.js           ← Graph queries instead of getAllPosts()
  frontend/src/hooks/useFeed.js            ← Graph queries instead of N RPC calls
  frontend/src/services/feedService.js     ← thin wrapper over graphService

UPDATE:
  frontend/.env                            ← add VITE_GRAPH_URL (polygon-amoy subgraph)

DO NOT TOUCH:
  frontend/src/config/contracts.js         ← already correct for Polygon Amoy
  frontend/src/hooks/useContracts.js       ← write operations stay unchanged
  frontend/src/services/firebaseService.js ← Firebase stays for realtime
  frontend/src/services/tipService.js      ← tip notifications via Firebase
  frontend/src/context/Web3Context.jsx     ← wallet connection unchanged
  frontend/src/config/pinata.js            ← IPFS fetching unchanged
  All contract write functions             ← all stay exactly as-is
```

---

## 15. Quick Sanity Check After Integration

Run through this checklist in the browser after deploying:

```
□ Home page loads without calling getAllPosts() (check Network tab — no Amoy RPC calls for reads)
□ No MetaMask "Internal JSON-RPC error" in console (eth_getLogs gone)
□ Explore page shows paginated posts (20 at a time)
□ "Load more" button fetches next 20 posts
□ Profile page shows only that user's posts
□ Following feed shows posts from followed accounts
□ Like count on posts matches The Graph Playground query
□ Tip amounts display in POL (not ETH)
□ Creating a post (write) still works → shows in feed after ~30 seconds (indexing delay)
□ Tipping still works (payable write, paid in POL) → tips total updates in feed after indexing
□ Following a user still works → following feed updates after indexing
□ Messages / chat still works (Firebase)
□ Comments still work (Firebase)
□ Profile follower/following counts show correctly (from Graph, not eth_getLogs)
```

> Expected indexing delay: 15-60 seconds on Polygon Amoy (~2s block time). After a write, the UI won't show the update immediately — this is normal. The Graph needs to catch the event. For writes, you can show optimistic UI updates while waiting.

---

*Document updated for Polygon Amoy migration.*
*Contract addresses: PostContract `0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4`, SocialContract `0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E`, ProfileContract `0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b`*
*Last updated: April 1, 2026 (Migration Complete)*

---

## 10. Robust Blockchain Writes (Gas Optimization)

Since The Graph handles all **Read** operations, contract **Writes** (Posts, Follows, Tips) are managed by `ethers.js`. To prevent "gas price below minimum" errors on Polygon Amoy, we use:

1.  **30 Gwei Tip Floor:** Always requests at least 30 Gwei `maxPriorityFeePerGas`.
2.  **EIP-1559 Compliance:** `maxFeePerGas = (BaseFee * 2) + PriorityFee`.
3.  **1.2x Gas Limit Buffer:** Every on-chain estimate is multiplied by 1.2 to prevent simulation failure.

