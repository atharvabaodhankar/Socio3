// mobile/src/config/contracts.ts
// Verified Smart Contract Addresses & Config on Polygon Amoy (Chain ID: 80002)

export const CONTRACT_ADDRESSES = {
  POST_CONTRACT: '0x7d5D39d99A29b56bF53E84720Dea05E553Ef05e4',
  SOCIAL_CONTRACT: '0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E',
  PROFILE_CONTRACT: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
  ENTRY_POINT_0_6: '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789',
};

export const DEPLOYMENT_BLOCK = 14000000;

export const POST_CONTRACT_ABI = [
  'function createPost(string _ipfsHash) external',
  'function getPost(uint256 _postId) external view returns (tuple(address author, string ipfsHash, uint256 timestamp, uint256 id, bool isRemoved, string removalReason))',
  'function getAllPosts() external view returns (tuple(address author, string ipfsHash, uint256 timestamp, uint256 id, bool isRemoved, string removalReason)[])',
  'function getPostsByAuthor(address _author) external view returns (tuple(address author, string ipfsHash, uint256 timestamp, uint256 id, bool isRemoved, string removalReason)[])',
  'event PostCreated(uint256 indexed postId, address indexed author, string ipfsHash, uint256 timestamp)',
  'event PostRemoved(uint256 indexed postId, address indexed author, string reason)',
];

export const SOCIAL_CONTRACT_ABI = [
  'function likePost(uint256 _postId) external',
  'function unlikePost(uint256 _postId) external',
  'function tipPost(uint256 _postId, address _recipient) external payable',
  'function followUser(address _user) external',
  'function unfollowUser(address _user) external',
  'function hasUserLiked(uint256 _postId, address _user) external view returns (bool)',
  'function getLikesCount(uint256 _postId) external view returns (uint256)',
  'function getTipsAmount(uint256 _postId) external view returns (uint256)',
  'function getFollowerCount(address _user) external view returns (uint256)',
  'function getFollowingCount(address _user) external view returns (uint256)',
  'event PostLiked(uint256 indexed postId, address indexed liker)',
  'event PostUnliked(uint256 indexed postId, address indexed unliker)',
  'event PostTipped(uint256 indexed postId, address indexed tipper, address indexed recipient, uint256 amount)',
];

export const PROFILE_CONTRACT_ABI = [
  'function createProfile(string ipfsHash, string username) external',
  'function updateProfile(string ipfsHash) external',
  'function getProfile(address user) external view returns (string ipfsHash, uint256 timestamp, bool exists)',
  'function getUsername(address user) external view returns (string)',
  'function hasProfile(address user) external view returns (bool)',
  'function isUsernameAvailable(string username) external view returns (bool)',
];
