// mobile/src/services/theGraphService.ts
// Real The Graph Subgraph Client & IPFS Metadata Service for Socio3 Polygon Amoy

import { ENV } from '@/config/env';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { ipfsService } from './ipfsService';

interface GraphPost {
  id: string;
  ipfsHash: string;
  timestamp: string;
  likesCount?: string;
  tipsTotal?: string;
  reportCount?: string;
  author: {
    id: string;
    username?: string;
    profileIpfsHash?: string;
    followerCount?: string;
  };
}

interface GraphUser {
  id: string;
  username?: string | null;
  profileIpfsHash?: string | null;
  followerCount?: string;
  followingCount?: string;
  totalTipsReceived?: string;
}

/**
 * Execute GraphQL query against Socio3 studio subgraph
 */
async function executeGraphQuery<T>(query: string, variables: Record<string, any> = {}): Promise<T> {
  const res = await fetch(ENV.GRAPH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  });

  if (!res.ok) {
    throw new Error(`The Graph query HTTP error: ${res.status}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`The Graph error: ${json.errors[0].message}`);
  }

  return json.data;
}

/**
 * Construct safe dedicated Pinata Gateway URL for an IPFS hash
 */
export function getDedicatedIpfsUrl(hash: string): string {
  return ipfsService.resolveUrl(hash);
}

/**
 * Resolve IPFS metadata via ipfsService
 */
async function resolveIpfsMetadata(ipfsHash: string): Promise<{ imageUrl: string; caption: string }> {
  if (!ipfsHash) return { imageUrl: '', caption: '' };
  const meta = await ipfsService.fetchMetadata(ipfsHash);
  return {
    imageUrl: meta.imageUrl || ipfsService.resolveUrl(ipfsHash),
    caption: meta.caption || '',
  };
}

/**
 * Map raw GraphPost to mobile Post object
 */
export async function mapGraphPostToMobilePost(gp: GraphPost): Promise<Post> {
  const authorAddr = (gp.author?.id || '').toLowerCase();
  const metadata = await resolveIpfsMetadata(gp.ipfsHash);
  const timestampNum = parseInt(gp.timestamp, 10) * 1000;
  const authorProfileHash = gp.author?.profileIpfsHash || null;
  const authorAvatarUrl = authorProfileHash
    ? ipfsService.resolveUrl(authorProfileHash)
    : `https://effigy.im/a/${authorAddr}.png`;

  return {
    id: gp.id,
    author: authorAddr,
    authorUsername: gp.author?.username || null,
    authorProfileHash,
    authorAvatarUrl,
    ipfsHash: gp.ipfsHash,
    caption: metadata.caption || 'Exploring Web3 social on Polygon Amoy! ⚡️',
    imageUrl: metadata.imageUrl || ipfsService.resolveUrl(gp.ipfsHash),
    likesCount: parseInt(gp.likesCount || '0', 10),
    commentsCount: (gp as any).commentCount ?? 0,
    tipsTotal: parseFloat(gp.tipsTotal || '0'),
    hasLiked: false,
    timestamp: !isNaN(timestampNum) ? timestampNum : Date.now(),
    trendingScore: (gp as any).trendingScore,
    feedScore: (gp as any).feedScore,
  };
}

/**
 * Map raw GraphUser to mobile UserProfile object
 */
function mapGraphUserToProfile(u: GraphUser): UserProfile {
  const cleanAddr = (u.id || '').toLowerCase();
  const username = u.username ? `@${u.username}` : `@${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)}`;
  const displayName = u.username || `${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)}`;
  const avatarUrl = u.profileIpfsHash
    ? getDedicatedIpfsUrl(u.profileIpfsHash)
    : `https://effigy.im/a/${cleanAddr}.png`;

  return {
    address: cleanAddr,
    username,
    displayName,
    bio: 'Web3 Creator on Socio3 Polygon Amoy',
    avatarUrl,
    followersCount: parseInt(u.followerCount || '0', 10),
    followingCount: parseInt(u.followingCount || '0', 10),
    totalTipsReceived: parseFloat(u.totalTipsReceived || '0')
  };
}

export const theGraphService = {
  /**
   * Fetch real on-chain feed posts ordered by recency
   */
  async getFeedPosts(page = 0, pageSize = 20): Promise<Post[]> {
    const query = `
      query GetFeedPosts($first: Int!, $skip: Int!) {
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

    const data = await executeGraphQuery<{ posts: GraphPost[] }>(query, {
      first: pageSize,
      skip: page * pageSize
    });

    if (!data?.posts || data.posts.length === 0) {
      return [];
    }

    return await Promise.all(data.posts.map(mapGraphPostToMobilePost));
  },

  /**
   * Fetch following feed — posts from addresses the user follows
   */
  async getFollowingFeed(
    userAddress: string,
    page = 0,
    pageSize = 20
  ): Promise<{ posts: Post[]; hasFollowing: boolean }> {
    const cleanAddr = userAddress.toLowerCase().trim();
    if (!cleanAddr) {
      return { posts: [], hasFollowing: false };
    }

    // Step 1: Query The Graph Follow entities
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

    try {
      const followData = await executeGraphQuery<{ follows: { followed: { id: string } }[] }>(
        followQuery,
        { follower: cleanAddr }
      );

      const followedAddresses = (followData?.follows || []).map((f) => f.followed.id.toLowerCase());

      if (followedAddresses.length === 0) {
        return { posts: [], hasFollowing: false };
      }

      // Step 2: Fetch posts from followed addresses
      const postsQuery = `
        query GetFollowingFeed($authors: [String!]!, $first: Int!, $skip: Int!) {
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

      const postsData = await executeGraphQuery<{ posts: GraphPost[] }>(postsQuery, {
        authors: followedAddresses,
        first: pageSize,
        skip: page * pageSize,
      });

      if (!postsData?.posts || postsData.posts.length === 0) {
        return { posts: [], hasFollowing: true };
      }

      const mappedPosts = await Promise.all(postsData.posts.map(mapGraphPostToMobilePost));
      return { posts: mappedPosts, hasFollowing: true };
    } catch (err) {
      console.warn('[TheGraphService] getFollowingFeed failed:', err);
      return { posts: [], hasFollowing: false };
    }
  },

  /**
   * Fetch real creators for the top Stories bar
   */
  async getCreators(first = 25): Promise<UserProfile[]> {
    const query = `
      query GetCreators($first: Int!) {
        users(
          first: $first
          where: { username_not: null }
          orderBy: followerCount
          orderDirection: desc
        ) {
          id
          username
          profileIpfsHash
          followerCount
          followingCount
          totalTipsReceived
        }
      }
    `;

    try {
      const data = await executeGraphQuery<{ users: GraphUser[] }>(query, { first });
      if (!data?.users || data.users.length === 0) return [];
      return data.users.map(mapGraphUserToProfile);
    } catch (err) {
      console.warn('[TheGraphService] getCreators error:', err);
      return [];
    }
  },

  /**
   * Fetch real explore posts based on filter (recent, trending, top tipped)
   */
  async getExplorePosts(filter: 'recent' | 'trending' | 'tipped' = 'trending'): Promise<Post[]> {
    let orderBy = 'likesCount';
    if (filter === 'recent') orderBy = 'timestamp';
    if (filter === 'tipped') orderBy = 'tipsTotal';

    const query = `
      query GetExplorePosts($orderBy: Post_orderBy!) {
        posts(
          first: 30
          orderBy: $orderBy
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
          }
        }
      }
    `;

    try {
      const data = await executeGraphQuery<{ posts: GraphPost[] }>(query, { orderBy });
      if (!data?.posts || data.posts.length === 0) return [];
      return await Promise.all(data.posts.map(mapGraphPostToMobilePost));
    } catch (err) {
      console.warn('[TheGraphService] getExplorePosts error:', err);
      return [];
    }
  },

  /**
   * Real on-chain search for posts and creators
   */
  async search(queryText: string): Promise<{ users: UserProfile[]; posts: Post[] }> {
    const clean = queryText.toLowerCase().trim();
    if (!clean) return { users: [], posts: [] };

    const query = `
      query SearchGraph {
        users(first: 35, where: { username_not: null }) {
          id
          username
          profileIpfsHash
          followerCount
          followingCount
        }
        posts(first: 40, orderBy: timestamp, orderDirection: desc, where: { isRemoved: false }) {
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

    try {
      const data = await executeGraphQuery<{ users: GraphUser[]; posts: GraphPost[] }>(query);

      // Filter users matching query (username or address)
      const matchingUsers = (data?.users || [])
        .filter((u) => {
          const name = (u.username || '').toLowerCase();
          const addr = (u.id || '').toLowerCase();
          return name.includes(clean) || addr.includes(clean);
        })
        .map(mapGraphUserToProfile);

      // Map matching posts
      const mappedPosts = await Promise.all((data?.posts || []).map(mapGraphPostToMobilePost));
      const matchingPosts = mappedPosts.filter((p) => {
        const caption = (p.caption || '').toLowerCase();
        const author = (p.author || '').toLowerCase();
        return caption.includes(clean) || author.includes(clean);
      });

      return {
        users: matchingUsers,
        posts: matchingPosts
      };
    } catch (err) {
      console.warn('[TheGraphService] search error:', err);
      return { users: [], posts: [] };
    }
  },

  /**
   * Fetch a single on-chain post by ID
   */
  async getPostById(id: string): Promise<Post | null> {
    const query = `
      query GetPostById($id: ID!) {
        post(id: $id) {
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

    try {
      const data = await executeGraphQuery<{ post: GraphPost | null }>(query, { id });
      if (!data?.post) return null;
      return await mapGraphPostToMobilePost(data.post);
    } catch (err) {
      console.warn(`[TheGraphService] getPostById(${id}) failed:`, err);
      return null;
    }
  },

  /**
   * Fetch real on-chain posts created by a specific author
   */
  async getPostsByAuthor(authorAddress: string): Promise<Post[]> {
    const cleanAddr = authorAddress.toLowerCase().trim();
    const query = `
      query GetPostsByAuthor($author: String!) {
        posts(
          first: 30
          orderBy: timestamp
          orderDirection: desc
          where: { isRemoved: false, author_: { id: $author } }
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

    try {
      const data = await executeGraphQuery<{ posts: GraphPost[] }>(query, { author: cleanAddr });
      if (!data?.posts || data.posts.length === 0) return [];
      return await Promise.all(data.posts.map(mapGraphPostToMobilePost));
    } catch (err) {
      console.warn(`[TheGraphService] getPostsByAuthor(${cleanAddr}) failed:`, err);
      return [];
    }
  },

  /**
   * Fetch creator on-chain profile stats
   */
  async getUserProfile(userAddress: string): Promise<UserProfile | null> {
    const cleanAddr = userAddress.toLowerCase().trim();
    const query = `
      query GetUser($id: ID!) {
        user(id: $id) {
          id
          username
          profileIpfsHash
          followerCount
          followingCount
          totalTipsReceived
        }
      }
    `;

    try {
      const data = await executeGraphQuery<{ user: any }>(query, { id: cleanAddr });
      const u = data?.user;
      if (!u) {
        return {
          address: cleanAddr,
          username: `@${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)}`,
          displayName: `${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)}`,
          bio: 'Decentralized Social Explorer on Polygon Amoy',
          avatarUrl: `https://effigy.im/a/${cleanAddr}.png`,
          followersCount: 0,
          followingCount: 0,
          totalTipsReceived: 0
        };
      }

      return mapGraphUserToProfile(u);
    } catch (err) {
      console.warn(`[TheGraphService] getUserProfile(${cleanAddr}) failed:`, err);
      return null;
    }
  }
};
