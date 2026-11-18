/**
 * ============================================================================
 * TEMPORARY MOCK DATA REPOSITORY FOR SOCIO3 MOBILE (PHASE 3)
 * ============================================================================
 * This file isolates all mock datasets used during UI development.
 * It will be replaced by real GraphQL/TheGraph and REST API calls in Phase 5.
 * ============================================================================
 */

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { SparksTransaction } from '@/types/sparks';

export interface MockComment {
  id: string;
  postId: string;
  author: string;
  username: string;
  avatarUrl?: string;
  text: string;
  timestamp: number;
  sparksTip?: number; // Super comments carry Sparks tips
}

export const MOCK_CURRENT_USER: UserProfile = {
  address: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
  smartAccountAddress: '0x918F3398D20349A14948Ac4B3848b59A3E4829D1',
  username: 'atharva',
  displayName: 'Atharva Baodhankar',
  bio: 'Building decentralized social infrastructure on Polygon Amoy. ⚡️ Gasless Web3 with ERC-4337.',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&q=80',
  followersCount: 142,
  followingCount: 38,
  totalTipsReceived: 280,
};

export const MOCK_CREATORS: UserProfile[] = [
  MOCK_CURRENT_USER,
  {
    address: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
    username: 'radhika',
    displayName: 'Radhika Sharma',
    bio: 'Mobile Engineer & UI Artisan. Exploring crypto on-ramps and cross-platform UX.',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&q=80',
    followersCount: 320,
    followingCount: 54,
    totalTipsReceived: 640,
  },
  {
    address: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
    username: 'vitalik_fan',
    displayName: 'Account Abstraction Daily',
    bio: 'ERC-4337, Paymasters, and Gasless user onboarding on Ethereum L2s.',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&q=80',
    followersCount: 890,
    followingCount: 120,
    totalTipsReceived: 1250,
  },
  {
    address: '0x4F1B3E03487cD7A3b8e49C48194488A01980A481',
    username: 'polygon_amoy',
    displayName: 'Polygon Amoy Node',
    bio: 'Official Amoy testnet hub (Chain ID 80002). Fast blocks, low latency.',
    avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=300&q=80',
    followersCount: 2400,
    followingCount: 12,
    totalTipsReceived: 3800,
  },
  {
    address: '0x88AcF14709841B08C4909789123048a192801F49',
    username: 'elena_eth',
    displayName: 'Elena Rostova',
    bio: 'Digital artist & creative coder. Minting and sharing permanent decentralized media on Pinata IPFS.',
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&q=80',
    followersCount: 512,
    followingCount: 89,
    totalTipsReceived: 420,
  },
];

export const MOCK_POSTS: Post[] = [
  {
    id: '1',
    author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
    caption: 'Welcome to Socio3 Mobile! 🚀 Gasless social interactions, on-chain IPFS content, and zero-fee microtipping with Sparks.',
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
    ipfsHash: 'QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco',
    timestamp: Date.now() - 1000 * 60 * 35, // 35m ago
    likesCount: 38,
    commentsCount: 6,
    hasLiked: false,
  },
  {
    id: '2',
    author: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
    caption: 'Testing the dark theme design system on Android. NativeWind + Lucide icons look pixel-perfect next to the website! ✨ #web3 #socio3 #reactnative',
    imageUrl: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800&q=80',
    ipfsHash: 'QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx',
    timestamp: Date.now() - 1000 * 60 * 110, // ~2h ago
    likesCount: 64,
    commentsCount: 12,
    hasLiked: true,
  },
  {
    id: '3',
    author: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
    caption: 'Account Abstraction is the holy grail for Web3 onboarding. Users sign in with Google through Privy, get a smart account on Amoy, and pay zero gas! ⛽️❌',
    imageUrl: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=800&q=80',
    ipfsHash: 'QmPZ9gcCEpqKTo6aq61g2nXGUhM4iCL3ewB6LDXZCtioEB',
    timestamp: Date.now() - 1000 * 60 * 340, // ~5h ago
    likesCount: 112,
    commentsCount: 19,
    hasLiked: false,
  },
  {
    id: '4',
    author: '0x88AcF14709841B08C4909789123048a192801F49',
    caption: 'Sunset captured over Lisbon. Stored permanently on decentralized storage via Pinata IPFS Gateway. 🌅',
    imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
    ipfsHash: 'QmWYDkP2gk5qQ2Z2u233hL92k6eN368Q3q89X34p192XQx',
    timestamp: Date.now() - 1000 * 60 * 780, // ~13h ago
    likesCount: 85,
    commentsCount: 4,
    hasLiked: false,
  },
];

export const MOCK_COMMENTS: Record<string, MockComment[]> = {
  '1': [
    {
      id: 'c1',
      postId: '1',
      author: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
      username: 'radhika',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&q=80',
      text: 'Huge milestone! The mobile UI is super smooth and responsive.',
      timestamp: Date.now() - 1000 * 60 * 20,
      sparksTip: 25, // Super comment!
    },
    {
      id: 'c2',
      postId: '1',
      author: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
      username: 'vitalik_fan',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&q=80',
      text: 'Loving the gasless feel. No MetaMask popups interrupting the flow.',
      timestamp: Date.now() - 1000 * 60 * 15,
      sparksTip: 10,
    },
    {
      id: 'c3',
      postId: '1',
      author: '0x4F1B3E03487cD7A3b8e49C48194488A01980A481',
      username: 'polygon_amoy',
      text: 'Amoy testnet validators reporting full block finality. Keep rocking! 💜',
      timestamp: Date.now() - 1000 * 60 * 5,
    },
  ],
  '2': [
    {
      id: 'c4',
      postId: '2',
      author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
      username: 'atharva',
      text: 'Thanks! The component library matches the website 1:1.',
      timestamp: Date.now() - 1000 * 60 * 45,
      sparksTip: 50,
    },
  ],
};

export const MOCK_SPARKS_TRANSACTIONS: SparksTransaction[] = [
  {
    id: 'tx_welcome',
    type: 'welcome',
    amount: 50,
    timestamp: Date.now() - 1000 * 60 * 60 * 24 * 2, // 2 days ago
    status: 'completed',
  },
  {
    id: 'tx_tip_received_1',
    type: 'tip',
    amount: 25,
    fromAddress: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
    toAddress: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
    timestamp: Date.now() - 1000 * 60 * 60 * 8, // 8h ago
    status: 'completed',
  },
  {
    id: 'tx_tip_sent_1',
    type: 'tip',
    amount: -10,
    fromAddress: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
    toAddress: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
    timestamp: Date.now() - 1000 * 60 * 60 * 3, // 3h ago
    status: 'completed',
  },
];

