
const GRAPH_URL = process.env.GRAPH_URL;
console.log('[Graph Service] Initialized with URL:', GRAPH_URL);

const runQuery = async (query, variables = {}) => {
  if (!GRAPH_URL) {
    throw new Error('GRAPH_URL env variable not set');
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
      throw new Error(json.errors[0].message);
    }

    return json.data;
  } catch (error) {
    console.error('[Graph Service] Query failed:', error.message);
    throw error;
  }
};

/**
 * Fetch a pool of recent posts from the subgraph.
 */
export const getRecentPostsPool = async (limit = 150) => {
  const query = `
    query GetRecentPostsPool($first: Int!) {
      posts(
        first: $first
        orderBy: timestamp
        orderDirection: desc
        where: { isRemoved: false }
      ) {
        id
        ipfsHash
        timestamp
        likesCount
        tipsTotal
        hashtags
        mentions
        author {
          id
          username
          profileIpfsHash
          followerCount
        }
      }
    }
  `;

  const data = await runQuery(query, { first: limit });
  return data?.posts || [];
};

/**
 * Fetch the addresses of everyone followed by the given user.
 */
export const getFollowingList = async (userAddress) => {
  const query = `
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

  const data = await runQuery(query, { follower: userAddress.toLowerCase() });
  return (data?.follows || []).map(f => f.followed.id.toLowerCase());
};

/**
 * Fetch a single post by id to get its hashtags.
 */
export const getPostById = async (postId) => {
  const query = `
    query GetPost($id: ID!) {
      post(id: $id) {
        id
        hashtags
        mentions
      }
    }
  `;

  const data = await runQuery(query, { id: postId.toString() });
  return data?.post || null;
};
