// The Graph Query Service for Socio3
// Network: Polygon Amoy (chainId: 80002)
//
// All blockchain READ operations go through here instead of direct contract calls.
// WRITES still go through ethers.js contracts (createPost, likePost, tipPost, etc.)
//
// Why? eth_getLogs calls on Polygon Amoy hit strict RPC limits (even at 62-block chunks),
// causing the "Internal JSON-RPC error" MetaMask flooding seen in the console.
// The Graph indexes all contract events and exposes them via a single GraphQL endpoint.

// ─── Config ────────────────────────────────────────────────────────────────────
// Get GRAPH_URL from Studio → socio3 subgraph page → "Queries (HTTP)"
// Format: https://api.studio.thegraph.com/query/XXXXX/socio3/v0.0.1
const GRAPH_URL = import.meta.env.VITE_GRAPH_URL;

if (!GRAPH_URL) {
  console.warn('[Graph] ⚠️ VITE_GRAPH_URL not set in .env — The Graph queries will fail. Add it to frontend/.env');
}

// ─── Core Fetcher ──────────────────────────────────────────────────────────────
const graphQuery = async (query, variables = {}) => {
  if (!GRAPH_URL) {
    throw new Error('VITE_GRAPH_URL is not configured');
  }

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
 * Get paginated posts for Explore / Home page
 * Replaces: postContract.getAllPosts() (which fetched everything with no pagination)
 */
/**
 * Get paginated posts for Explore / Home page
 * Replaces: postContract.getAllPosts() (which fetched everything with no pagination)
 */
export const getAllPostsPaginated = async (page = 0, pageSize = 20, orderBy = 'timestamp', orderDirection = 'desc') => {
  const query = `
    query GetAllPosts($skip: Int!, $first: Int!, $orderBy: Post_orderBy!, $orderDirection: OrderDirection!) {
      posts(
        first: $first
        skip: $skip
        orderBy: $orderBy
        orderDirection: $orderDirection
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
    first: pageSize,
    orderBy,
    orderDirection
  });

  return data?.posts || [];
};

/**
 * Get posts by a specific author (for Profile page)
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
 * Get following feed — posts from addresses the user follows.
 * Replaces: feedService.getFollowingFeed() which made N isFollowing() RPC calls.
 * This is TWO GraphQL queries total, replacing a loop of potentially 100+ contract calls.
 */
export const getFollowingFeed = async (userAddress, page = 0, pageSize = 20) => {
  // Step 1: Get who this user follows (from The Graph's Follow entities)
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

  // Step 2: Get posts from those followed addresses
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
 * Get a single post by its on-chain ID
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
 * Get a user's full profile data from The Graph.
 * Replaces: profileContract.getProfile() + profileContract.getUsername()
 */
export const getUserFromGraph = async (address) => {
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
 * Get a user's follower/following counts and tip stats.
 * Replaces: queryFilterChunked (eth_getLogs for UserFollowed/UserUnfollowed events)
 * This is the primary fix for the RPC flooding on the Profile page.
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

/**
 * Check if followerAddress follows followedAddress.
 * Replaces: socialContract.isFollowing() (one RPC call per check)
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
 * Get all addresses that a user follows.
 * Replaces: queryFilterChunked with UserFollowed/UserUnfollowed filters
 */
export const getFollowingAddresses = async (userAddress) => {
  const query = `
    query GetFollowingAddresses($follower: String!) {
      follows(
        where: { follower: $follower }
        first: 1000
      ) {
        followed {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await graphQuery(query, { follower: userAddress.toLowerCase() });
  return (data?.follows || []).map(f => f.followed);
};

/**
 * Get all addresses that follow a user.
 * Replaces: queryFilterChunked with UserFollowed/UserUnfollowed filters (follower list)
 */
export const getFollowerAddresses = async (userAddress) => {
  const query = `
    query GetFollowerAddresses($followed: String!) {
      follows(
        where: { followed: $followed }
        first: 1000
      ) {
        follower {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await graphQuery(query, { followed: userAddress.toLowerCase() });
  return (data?.follows || []).map(f => f.follower);
};

// ─── Like Queries ──────────────────────────────────────────────────────────────

/**
 * Check if a user has liked a specific post.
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
 * Get on-chain likes count for a post.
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
 * Get trending posts sorted by on-chain likes count.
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
 * Get users with most followers (suggested creators).
 * Replaces: client-side sorting over all users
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
 * Get tip history for a post. Amounts are in POL on Polygon Amoy.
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
 * Get total POL received by a user from tips.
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

/**
 * Search users on-chain using case-insensitive contains match via The Graph.
 */
export const searchUsersInGraph = async (searchTerm, limit = 10) => {
  const query = `
    query SearchUsers($searchTerm: String!, $first: Int!) {
      users(
        where: { username_contains_nocase: $searchTerm }
        first: $first
      ) {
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

  try {
    const data = await graphQuery(query, { searchTerm: searchTerm.toLowerCase().trim(), first: limit });
    return data?.users || [];
  } catch (error) {
    console.error('[Graph] searchUsersInGraph failed:', error);
    return [];
  }
};
