/**
 * Socio3 Smart Contract Addresses & Network Constants
 * Directly mirrored from frontend/src/config/contracts.js
 * Deployment: Polygon Amoy (Chain ID 80002)
 */

export const CONTRACT_ADDRESSES = {
  POST_CONTRACT: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
  SOCIAL_CONTRACT: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
  PROFILE_CONTRACT: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
} as const;

export const ENTRYPOINT_V06_ADDRESS = '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789';

export const DEPLOYMENT_BLOCK = 14000000;

export const PROFILE_CONTRACT_ABI = [
  {
    type: 'function',
    name: 'createProfile',
    stateMutability: 'nonpayable',
    inputs: [
      { type: 'string', name: 'ipfsHash' },
      { type: 'string', name: 'username' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'updateProfile',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'string', name: 'ipfsHash' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'updateUsername',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'string', name: 'newUsername' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'getProfile',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: 'user' }],
    outputs: [
      { type: 'string', name: 'ipfsHash' },
      { type: 'uint256', name: 'timestamp' },
      { type: 'bool', name: 'exists' },
    ],
  },
  {
    type: 'function',
    name: 'getUsername',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: 'user' }],
    outputs: [{ type: 'string', name: '' }],
  },
  {
    type: 'function',
    name: 'getUserByUsername',
    stateMutability: 'view',
    inputs: [{ type: 'string', name: 'username' }],
    outputs: [{ type: 'address', name: '' }],
  },
  {
    type: 'function',
    name: 'hasProfile',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: 'user' }],
    outputs: [{ type: 'bool', name: '' }],
  },
  {
    type: 'function',
    name: 'isUsernameAvailable',
    stateMutability: 'view',
    inputs: [{ type: 'string', name: 'username' }],
    outputs: [{ type: 'bool', name: '' }],
  },
] as const;

export const POST_CONTRACT_ABI = [
  {
    type: 'function',
    name: 'createPost',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'string', name: '_ipfsHash' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'postCount',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint256', name: '' }],
  },
  {
    type: 'function',
    name: 'getPost',
    stateMutability: 'view',
    inputs: [{ type: 'uint256', name: '_postId' }],
    outputs: [
      {
        components: [
          { type: 'address', name: 'author' },
          { type: 'string', name: 'ipfsHash' },
          { type: 'uint256', name: 'timestamp' },
          { type: 'uint256', name: 'id' },
          { type: 'bool', name: 'isRemoved' },
          { type: 'string', name: 'removalReason' },
        ],
        internalType: 'struct PostContract.Post',
        name: '',
        type: 'tuple',
      },
    ],
  },
  {
    type: 'function',
    name: 'getAllPosts',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      {
        components: [
          { type: 'address', name: 'author' },
          { type: 'string', name: 'ipfsHash' },
          { type: 'uint256', name: 'timestamp' },
          { type: 'uint256', name: 'id' },
          { type: 'bool', name: 'isRemoved' },
          { type: 'string', name: 'removalReason' },
        ],
        internalType: 'struct PostContract.Post[]',
        name: '',
        type: 'tuple[]',
      },
    ],
  },
  {
    type: 'function',
    name: 'getPostsByAuthor',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: '_author' }],
    outputs: [
      {
        components: [
          { type: 'address', name: 'author' },
          { type: 'string', name: 'ipfsHash' },
          { type: 'uint256', name: 'timestamp' },
          { type: 'uint256', name: 'id' },
          { type: 'bool', name: 'isRemoved' },
          { type: 'string', name: 'removalReason' },
        ],
        internalType: 'struct PostContract.Post[]',
        name: '',
        type: 'tuple[]',
      },
    ],
  },
  {
    type: 'event',
    name: 'PostCreated',
    inputs: [
      { indexed: true, name: 'postId', type: 'uint256' },
      { indexed: true, name: 'author', type: 'address' },
      { indexed: false, name: 'ipfsHash', type: 'string' },
      { indexed: false, name: 'timestamp', type: 'uint256' },
    ],
  },
] as const;

export const SOCIAL_CONTRACT_ABI = [
  {
    type: 'event',
    name: 'PostLiked',
    inputs: [
      { indexed: true, name: 'postId', type: 'uint256' },
      { indexed: true, name: 'liker', type: 'address' },
    ],
  },
  {
    type: 'event',
    name: 'PostUnliked',
    inputs: [
      { indexed: true, name: 'postId', type: 'uint256' },
      { indexed: true, name: 'unliker', type: 'address' },
    ],
  },
  {
    type: 'function',
    name: 'followUser',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'address', name: '_user' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'unfollowUser',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'address', name: '_user' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'isFollowing',
    stateMutability: 'view',
    inputs: [
      { type: 'address', name: '_follower' },
      { type: 'address', name: '_followed' },
    ],
    outputs: [{ type: 'bool', name: '' }],
  },
  {
    type: 'function',
    name: 'followerCount',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: '' }],
    outputs: [{ type: 'uint256', name: '' }],
  },
  {
    type: 'function',
    name: 'followingCount',
    stateMutability: 'view',
    inputs: [{ type: 'address', name: '' }],
    outputs: [{ type: 'uint256', name: '' }],
  },
  {
    type: 'function',
    name: 'likePost',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'uint256', name: '_postId' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'unlikePost',
    stateMutability: 'nonpayable',
    inputs: [{ type: 'uint256', name: '_postId' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'hasLiked',
    stateMutability: 'view',
    inputs: [
      { type: 'uint256', name: '' },
      { type: 'address', name: '' },
    ],
    outputs: [{ type: 'bool', name: '' }],
  },
  {
    type: 'function',
    name: 'likesCount',
    stateMutability: 'view',
    inputs: [{ type: 'uint256', name: '' }],
    outputs: [{ type: 'uint256', name: '' }],
  },
  {
    type: 'function',
    name: 'getLikesCount',
    stateMutability: 'view',
    inputs: [{ type: 'uint256', name: '_postId' }],
    outputs: [{ type: 'uint256', name: '' }],
  },
] as const;
