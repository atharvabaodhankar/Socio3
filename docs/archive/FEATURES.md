> **Archived document.** Kept for history; it may not match the final code. See [docs/archive/README.md](README.md) and the [root README](../../README.md).

# Socio3 Features Documentation

> [!IMPORTANT]
> **V2 Architecture**: Socio3 now uses **Privy + ERC-4337 Account Abstraction** on **Polygon Amoy**. Social interactions (posts, likes, follows) are **100% gasless** for Google/email login users via the Pimlico paymaster. MetaMask is still supported.

Complete documentation of all features available in the Socio3 decentralized social media platform.

---

## Table of Contents

1. [Blockchain Features](#blockchain-features)
2. [User Authentication & Profiles](#user-authentication--profiles)
3. [Content Creation & Management](#content-creation--management)
4. [Social Interactions](#social-interactions)
5. [Messaging System](#messaging-system)
6. [Content Discovery](#content-discovery)
7. [Monetization](#monetization)
8. [Content Moderation](#content-moderation)
9. [User Experience Features](#user-experience-features)
10. [Admin Features](#admin-features)
11. [Security & Privacy](#security--privacy)

---

## Blockchain Features

### Smart Contract Architecture

**Three Separate Contracts (Polygon Amoy):**
- **PostContract** (`0x5d5C1d313f580027204e04E8D4E3162f37A661CF`)
  - Post creation and storage
  - Report submission and tracking
  - Automatic and manual content moderation
  
- **SocialContract** (`0xedb788eb4c9D5B0919C9e9c81947B8417FF57788`)
  - Follow/unfollow operations
  - Like/unlike posts
  - POL tip transfers (direct to creator, zero fees)
  - Social graph queries
  
- **ProfileContract** (`0x314FBc86715eD6a8f07C775e775CD4E61CF903Df`)
  - Profile creation and updates
  - Username registration and mapping
  - Username availability checks

### Blockchain Network (V2)
- **Network**: Polygon Amoy Testnet (Chain ID: 80002)
- **Auth / Wallet**: Privy SDK (Google, Email, MetaMask, WalletConnect)
- **Account Abstraction**: ERC-4337 via Permissionless.js + Pimlico Bundler/Paymaster
- **Gas Model**: Pimlico sponsors gas for all social interactions; users only spend POL on tips
- **Library**: Viem (AA layer) + Ethers.js v6 (reads, MetaMask signing)
- **The Graph**: GraphQL indexing replaces direct RPC calls for all feed/profile data

### On-Chain Data Storage
- Post IDs and author addresses
- Social graph (follows, likes)
- Report counts and types
- Tips received (POL)
- Profile IPFS hash references
- Username mappings

### ERC-4337 Account Abstraction
- Every Privy social login user gets a **Smart Account** (ERC-4337 SimpleSmartAccount)
- Smart Account address = on-chain profile identity (all posts/follows/tips under this address)
- Privy EOA = cryptographic signer — never needs gas, never exposed to app
- Pimlico paymaster sponsors gas for all social actions
- MetaMask users opt out of AA — their EOA is used directly

---

## User Authentication & Profiles

### Universal Login (V2)
- **Privy Auth**: Google, Email, Apple, MetaMask, WalletConnect — any method in one click
- **Embedded Wallets**: Privy auto-provisions a wallet for Google/Email users — no seed phrase
- **ERC-4337 Smart Account**: Auto-initialized from embedded wallet — gasless social UX
- Account change detection and network switching handled automatically by Privy
- Connection state persisted via React Context (`Web3Context`)

### Profile Management

**Profile Creation:**
- Username selection (3-20 characters, alphanumeric + underscore)
- Display name
- Bio (up to 500 characters)
- Profile picture upload
- Cover image upload
- Website URL
- Twitter handle
- All data stored on IPFS with hash on blockchain

**Profile Features:**
- Edit profile information
- Update profile picture and cover image
- Change username (with availability check)
- View follower/following counts
- View total tips earned
- View post count
- Public profile pages accessible via address or username

**Profile Display:**
- Formatted wallet addresses (0x1234...5678)
- Username or display name priority
- Profile picture with fallback to initials
- Cover image support
- Social links (website, Twitter)
- Real-time follower count updates

---

## Content Creation & Management

### Post Creation

**Upload Process:**
1. Image/video file selection (up to 10MB)
2. Client-side image compression (target ~1MB)
3. **NSFW Content Detection** (JigsawStack API)
   - Automatic scanning before upload
   - Real-time validation feedback
   - Blocks inappropriate content
4. Caption writing (up to 500 characters)
5. IPFS upload via Pinata
6. Metadata JSON creation
7. Blockchain transaction
8. Firebase document creation

**Supported Media:**
- Image formats: PNG, JPG, GIF, WebP
- Video formats: MP4
- Maximum file size: 10MB
- Automatic image optimization

**Advanced Post Options:**
- **Allow Comments Toggle**: Enable/disable comments on posts
- **Show Like Count Toggle**: Show/hide like count publicly
- Settings saved to Firebase
- Per-post configuration

### Content Storage

**IPFS (Pinata):**
- Post images and videos
- Profile pictures and cover images
- Metadata JSON files
- Permanent content pinning
- Authenticated gateway access
- Content-addressed storage

**Blockchain:**
- Post IDs and timestamps
- Author addresses
- IPFS hash references
- Removal status and reasons

**Firebase:**
- Comments (real-time)
- Post settings (comments, like visibility)
- Saved posts
- Liked posts tracking

### Post Features
- Image/video display
- Caption with hashtag support
- Timestamp display
- Author information
- Like count (if enabled)
- Comment count
- Tip amount display
- Share functionality
- Save/bookmark posts
- Report functionality

---

## Social Interactions

### Following System

**Features:**
- Follow/unfollow users
- Follower count display
- Following count display
- Cannot follow yourself
- Real-time follower updates
- Follow button with loading states
- Follow status persistence

**Follow Button Variants:**
- Primary (white background)
- Secondary (transparent with border)
- Small and large sizes
- Loading and disabled states

### Likes System

**Features:**
- Like/unlike posts
- Like count display (if enabled by post author)
- Heart animation on double-tap
- Optimistic UI updates
- Real-time like count synchronization
- Like status persistence
- Cannot like your own posts

**Like Interactions:**
- Single tap: Open post modal
- Double tap: Like post
- Heart button: Toggle like
- Animated heart overlay on like

### Comments System

**Features:**
- Add comments to posts
- Real-time comment updates
- Comment count display
- View all comments
- Comment author profiles
- Timestamp display
- Can be disabled by post author

**Comment Management:**
- Post comments via Firebase
- Real-time synchronization
- Character limit: 500 characters
- Enter key to submit
- Shift+Enter for new line
- Comment author navigation

### Saved Posts

**Features:**
- Save/bookmark posts
- View saved posts in profile
- Remove from saved
- Saved posts tab in profile
- Firebase-based storage
- User-specific saved collections

---

## Messaging System

### Real-Time Chat

**Features:**
- One-on-one messaging
- Real-time message delivery
- Message history
- Online/offline status indicators
- Last seen timestamps
- Typing indicators
- Message timestamps

**Message Management:**
- Send text messages
- Edit messages (own messages only)
- Delete messages (own messages only)
- Message reactions (emoji)
- Multiple reaction support
- Reaction toggle (add/remove)

**Chat Features:**
- Chat list with recent conversations
- Last message preview
- Unread message indicators (red badge with count)
- Real-time unread count updates
- Automatic mark as read when viewing chat
- Notification badges on Messages icon (desktop & mobile)
- Online status badges
- Profile picture in chat
- Navigate to user profile from chat

**Emoji Support:**
- Emoji picker with 100+ emojis
- Quick reaction emojis (8 common)
- Insert emojis in messages
- React to messages with emojis
- One reaction per user per message
- Visual reaction display

**User Presence:**
- Real-time online/offline status
- Green indicator for online users
- Gray indicator for offline users
- Last seen timestamp
- Automatic presence updates
- Presence tracking across app

---

## Content Discovery

### Home Feed

**Personalized Feed:**
- Posts from followed users
- Chronological order (newest first)
- Fallback to all posts if not following anyone
- Infinite scroll support
- Post count display
- Empty state with suggestions

**Feed Features:**
- Instagram-style centered layout
- Stories section (trending creators)
- Suggested creators sidebar
- Quick actions sidebar
- Auto-scroll button
- Refresh functionality

### Explore Page

**Discovery Features:**
- Trending posts (by likes)
- Most tipped posts
- Recent posts
- Filter tabs for sorting
- Grid and feed view options
- Trending creators sidebar
- Top posts grid (9 posts)

**Sorting Options:**
- Trending (by likes)
- Most Tipped (by ETH received)
- Recent (by timestamp)
- Real-time updates

### Search

**Search Capabilities:**
- Search by username
- Search by display name
- Search by wallet address
- Search by bio content
- Real-time search results
- Debounced search (300ms)
- Result caching (5 minutes)

**Search Results:**
- Profile picture display
- Username and display name
- Follower count
- Follow button
- Navigate to profile
- Highlight matching text

### Trending System

**Trending Creators:**
- Ranked by follower count
- Post count display
- Trending badge indicator
- Top 5 creators featured
- Exclude current user
- Real-time ranking updates

**Top Posts:**
- Ranked by likes
- Tip amount display
- Post preview grid
- Click to view full post
- Top 9 posts featured
- Hover stats overlay

---

## Monetization

### POL Tipping System (V2)

**Features:**
- Direct POL tips to creators (Polygon Amoy native token)
- Zero platform fees (100% to creator)
- **Gas sponsored** by Pimlico paymaster — users only pay the tip value, not gas
- Minimum tip: 0.001 POL
- Quick amounts: 0.001, 0.005, 0.01, 0.05, 0.1 POL
- Custom tip amounts
- Profile tips (TipModal) and post tips (PostCard) — two separate entry points

**Dual Tipping Paths:**
- **Privy users**: `smartAccountClient.sendTransaction()` for profile tips; `smartAccountClient.writeContract(tipPost)` for post tips — gas sponsored
- **MetaMask users**: `signer.sendTransaction()` direct — user pays gas
- Both paths save tip records to Firebase for notifications

**Smart Balance UX:**
- TipModal shows Smart Account balance (the active tipping wallet)
- If Smart Account is empty but EOA has POL → amber bridge banner shown
- If both empty → blue faucet CTA shown
- Bridge card on Wallet page: one-click EOA→Smart Account transfer

**Tip Tracking:**
- Total tips received per post (on-chain)
- Total tips received per user (on-chain)
- Tip history saved to Firebase
- Real-time tip notifications
- Transaction hash recording

**Tip Notifications:**
- Real-time tip notifications
- Sender information
- Tip amount display
- Post preview
- Transaction details
- Tip message support
- Notification dashboard

**Tip Dashboard:**
- View all received tips
- Sender profiles
- Tip amounts
- Timestamps
- Post references
- Total earnings display

### Welcome Gift System (V2)

**Automatic POL Gifting:**
- Triggers automatically on new profile creation
- Sends 0.5 POL to the Privy **EOA address** (not Smart Account — avoids revert)
- One-time gift per address tracked in Firebase
- Firebase tracking with chain ID to prevent multi-chain abuse
- User bridges from EOA to Smart Account via Wallet page bridge card

**Why EOA, not Smart Account?**
The standard faucet sends transfers with a fixed ~25k gas limit. Deployed Smart Account contracts need >25k gas for their `receive()` delegation → reverts. Sending to the EOA (a plain address) always succeeds at 21k gas.

---

## Content Moderation

### Community Reporting

**Report System:**
- 5 report categories:
  1. Spam
  2. Inappropriate Content
  3. Harassment
  4. Copyright Violation
  5. Other
- Custom reason text
- One report per user per post
- Cannot report own posts
- Report count tracking
- Firebase notification system

**Report Tracking:**
- Report count per post
- Reporter addresses
- Report types and reasons
- Timestamps
- Report status (pending/resolved)
- Admin dashboard visibility

### Automatic Moderation

**Auto-Removal Scenarios:**

1. **High Report Threshold:**
   - 5+ reports → Automatic removal
   - Regardless of like count
   - Immediate action

2. **Low Engagement:**
   - 0 likes + 3+ reports → Removal
   - Indicates poor quality content
   - Community consensus

3. **Report-to-Like Ratio:**
   - Reports ≥ (Likes × 2) → Removal
   - Example: 10 likes, 20 reports = REMOVED
   - Configurable threshold

**Removal Process:**
- Post marked as removed on blockchain
- Removal reason recorded
- Event emitted for tracking
- Post hidden from all feeds
- Author notified
- Irreversible action

### Manual Moderation

**Admin Controls:**
- Manual post removal
- Custom removal reasons
- View all reports
- Report statistics
- Removed posts list
- Moderation dashboard

**Admin Dashboard:**
- Total reports count
- Pending reports count
- Removed posts count
- Recent reports table
- Report type breakdown
- Status tracking

---

## User Experience Features

### Responsive Design
- Mobile-first approach
- Tablet optimization
- Desktop layouts
- Touch-friendly interactions
- Adaptive navigation
- Responsive images

### Animations & Transitions
- Smooth page transitions
- Loading animations
- Success/error modals
- Heart animation on like
- Hover effects
- Scale transitions
- Fade effects

### Loading States
- Skeleton screens
- Spinner animations
- Progress indicators
- Optimistic UI updates
- Loading modals
- Disabled button states

### Error Handling
- User-friendly error messages
- Retry functionality
- Network error detection
- Transaction failure handling
- IPFS upload failures
- Fallback mechanisms

### Modals & Overlays
- Post detail modal
- Tip modal
- Share modal
- Report modal
- Success modal
- Error modal
- Loading modal
- Edit profile modal
- Welcome gift modal

### Navigation
- React Router integration
- Navbar with active states
- Profile navigation
- Post navigation
- Back button support
- Scroll to top
- Auto-scroll button

### Notifications
- Tip notifications
- Follow notifications
- Like notifications
- Comment notifications
- Report notifications
- Unread message notifications (red badge)
- Real-time updates
- Notification badges on navigation icons
- Badge count display (1-9 or 9+)

### Accessibility
- Keyboard navigation
- ARIA labels
- Focus management
- Screen reader support
- High contrast mode
- Touch target sizes

---

## Admin Features

### Admin Dashboard

**Access Control:**
- Owner-only access
- Wallet address verification
- Secure admin routes
- Permission checks

**Dashboard Features:**
- Statistics overview
- Recent reports table
- Report filtering
- Status management
- Moderation actions

**Statistics:**
- Total reports count
- Pending reports count
- Removed posts count
- Report type breakdown
- Time-based analytics

**Report Management:**
- View all reports
- Filter by status
- Filter by type
- Sort by date
- Report details
- Reporter information

### Moderation Tools

**Manual Actions:**
- Remove posts manually
- Add custom removal reasons
- View removed posts
- Restore posts (if needed)
- Ban users (future feature)

**Configurable Settings:**
- Report threshold adjustment
- Report-to-like ratio tuning
- Auto-moderation rules
- Whitelist management

---

## Security & Privacy

### Wallet Security
- Private keys never exposed
- MetaMask isolation
- Transaction signing required
- User approval for all actions
- Secure RPC connections

### Data Privacy
- No email or password storage
- Wallet-based identity
- User-controlled data
- IPFS content addressing
- Decentralized storage

### Content Security
- NSFW content detection
- Automated content scanning
- Community reporting
- Transparent moderation
- Immutable blockchain records

### Transaction Security
- Gas estimation
- Transaction confirmation
- Error handling
- Revert protection
- Reentrancy guards

### API Security
- Authenticated IPFS gateway
- Rate limiting
- CORS protection
- Environment variables
- Secure endpoints

### Firebase Security
- Security rules enforcement
- User-specific data access
- Read/write permissions
- Query limitations
- Data validation

---

## Technical Features

### Performance Optimization
- Client-side image compression
- Lazy loading
- Infinite scroll
- Caching strategies
- Debounced search
- Optimistic UI updates

### State Management
- React Context API
- Custom hooks
- Local state management
- Real-time synchronization
- Persistent state

### Real-Time Features
- Firebase Firestore listeners
- WebSocket connections
- Live presence tracking
- Instant notifications
- Real-time comments
- Live like counts
- Unread message tracking
- Automatic read status updates

### Error Recovery
- Automatic retries
- Exponential backoff
- Fallback mechanisms
- User notifications
- Transaction monitoring

### Browser Compatibility
- Modern browser support
- MetaMask integration
- Web3 provider detection
- Fallback for unsupported features

---

## Future Features (Roadmap)

### Planned Features
- Mobile app (iOS/Android)
- NFT profile pictures
- Token-gated communities
- Cross-chain support
- Video posts
- Stories feature
- Live streaming
- Group chats
- Post scheduling
- Analytics dashboard
- Creator monetization tools
- Subscription tiers
- Enhanced moderation AI
- Multi-language support
- Dark/light theme toggle

---

## Feature Summary

### Core Features (V2)
✅ Universal login (Google, Email, MetaMask)
✅ ERC-4337 Smart Account — gasless social interactions
✅ Profile creation and management (gasless)
✅ Post creation with IPFS storage (gasless)
✅ Like, comment, and share (gasless)
✅ Follow/unfollow users (gasless)
✅ POL tipping system (gas sponsored)
✅ EOA→Smart Account bridge card (Wallet page)
✅ Faucet POL gifting → EOA with bridge flow
✅ Real-time messaging
✅ Unread message notifications
✅ Content discovery (Explore, Search)
✅ Multi-source search (Firebase + The Graph)
✅ Self-healing Firebase user mappings
✅ Community reporting (gasless)
✅ Automatic moderation
✅ Admin dashboard
✅ Saved posts
✅ NSFW content detection
✅ Post settings (comments, likes)
✅ Message reactions
✅ User presence tracking
✅ The Graph GraphQL feed indexing

### Advanced Features
✅ Optimistic UI updates
✅ Real-time synchronization
✅ Infinite scroll
✅ Responsive design
✅ Skeleton loaders
✅ Error handling
✅ Loading states
✅ Animations
✅ Modals
✅ Notifications
✅ Search with prefix matching
✅ Trending algorithms
✅ Gas optimization via paymaster
✅ Security best practices

---

## Technology Stack (V2)

### Frontend
- React 19
- Vite
- Vanilla CSS (custom design system)
- React Router DOM 7
- Ethers.js 6 (reads + MetaMask signing)
- Viem (ERC-4337 UserOperation building)

### Auth & Account Abstraction
- **Privy SDK** (Google, Email, MetaMask auth + embedded wallets)
- **Permissionless.js** (ERC-4337 SimpleSmartAccount)
- **Pimlico** (Bundler + Verifying Paymaster)
- EntryPoint: `0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789` (v0.6)

### Blockchain
- Polygon Amoy Testnet (Chain ID: 80002)
- Solidity 0.8.28
- Hardhat
- The Graph Protocol (GraphQL indexing)

### Storage
- IPFS (Pinata)
- Firebase Firestore (real-time + search index)
- Upstash Redis (IPFS metadata cache, 7-day TTL)

### APIs & Services
- JigsawStack (NSFW detection)
- Pinata (IPFS pinning + dedicated gateway)
- Polygon Amoy Faucet (POL gifting, via backend proxy)
- Pimlico API (ERC-4337 bundler + paymaster)

### Development Tools
- ESLint
- Git
- npm
- Vercel (frontend deployment)
- Node.js / Express (backend API server)

---

## Deployment

### Frontend
- **Platform**: Vercel
- **URL**: https://socio3.vercel.app
- **Build**: Vite production build
- **Environment**: Production

### Smart Contracts
- **Network**: Sepolia Testnet
- **Deployment**: Hardhat Ignition
- **Verification**: Etherscan
- **Gas Optimization**: Enabled

### IPFS
- **Provider**: Pinata
- **Gateway**: Authenticated
- **Pinning**: Permanent
- **CDN**: Global distribution

### Firebase
- **Hosting**: Firebase Hosting
- **Database**: Firestore
- **Rules**: Security rules enabled
- **Indexes**: Optimized queries

---

## Getting Started

### For Users
1. Install MetaMask browser extension
2. Create or import wallet
3. Visit https://socio3.vercel.app
4. Connect wallet
5. Receive welcome gift (0.005 ETH)
6. Create profile
7. Start posting and interacting!

### For Developers
1. Clone repository
2. Install dependencies: `npm install`
3. Configure environment variables
4. Start development server: `npm run dev`
5. Deploy contracts: `npx hardhat ignition deploy`
6. Build frontend: `npm run build`
7. Deploy to Vercel

---

## Support & Documentation

### Resources
- GitHub Repository: https://github.com/atharvabaodhankar/Socio3
- Live Demo: https://socio3.vercel.app
- README: Comprehensive setup guide
- DESIGN.md: Architecture documentation
- DEPLOYMENT_FRESH.md: Deployment guide

### Community
- Report issues on GitHub
- Feature requests welcome
- Contributions encouraged
- Open source project

---

**Last Updated**: February 7, 2026
**Version**: 1.0.0
**License**: none chosen yet (this line used to say MIT, but the repository root has no license file)
