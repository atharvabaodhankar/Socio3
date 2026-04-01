// feedService.js
// Network: Polygon Amoy (chainId: 80002)
//
// Previously: this file made N direct RPC calls to socialContract.isFollowing()
// for every post author to check if the current user follows them.
// At scale this was completely broken (100 posts = 100 RPC calls).
//
// Now: all reads delegate to The Graph via graphService.js.
// The Graph indexes UserFollowed/UserUnfollowed events and exposes Follow entities,
// allowing a single GraphQL query to replace the entire loop.

export {
  getFollowingFeed,
  getAllPostsPaginated as getAllPostsFeed
} from './graphService';

// --- Backward compatibility exports ---
// Components that import these functions by name from feedService.js continue to work.

export const getFollowingCount = async (userAddress) => {
  const { getUserStats } = await import('./graphService');
  const stats = await getUserStats(userAddress);
  return Number(stats?.followingCount || 0);
};

export const hasFollowing = async (userAddress) => {
  const { getFollowingFeed } = await import('./graphService');
  const result = await getFollowingFeed(userAddress, 0, 1);
  return result.hasFollowing;
};