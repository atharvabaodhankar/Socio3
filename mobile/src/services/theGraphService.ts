// mobile/src/services/theGraphService.ts
// Real The Graph Subgraph Client for Socio3 on Polygon Amoy

import { ENV } from '@/config/env';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';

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
 * Resolve IPFS metadata to get real post image and caption
 */
async function resolveIpfsMetadata(ipfsHash: string): Promise<{ imageUrl: string; caption: string }> {
  if (!ipfsHash) return { imageUrl: '', caption: '' };

  const gatewayUrl = `${ENV.PINATA_GATEWAY_URL}/ipfs/${ipfsHash}`;

  try {
    const res = await fetch(gatewayUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      return { imageUrl: `https://ipfs.io/ipfs/${ipfsHash}`, caption: '' };
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.startsWith('image/')) {
      return { imageUrl: gatewayUrl, caption: '' };
    }

    const json = await res.json();
    let imgUrl = json.imageUrl || json.image || '';
    if (imgUrl.startsWith('ipfs://')) {
      imgUrl = `${ENV.PINATA_GATEWAY_URL}/ipfs/${imgUrl.replace('ipfs://', '')}`;
    }
    if (imgUrl.includes('?')) {
      imgUrl = imgUrl.split('?')[0];
    }

    return {
      imageUrl: imgUrl || gatewayUrl,
      caption: json.caption || json.description || json.name || ''
    };
  } catch (err) {
    return {
      imageUrl: `${ENV.PINATA_GATEWAY_URL}/ipfs/${ipfsHash}`,
      caption: ''
    };
  }
}

/**
 * Map raw GraphPost to mobile Post object
 */
async function mapGraphPostToMobilePost(gp: GraphPost): Promise<Post> {
  const authorAddr = (gp.author?.id || '').toLowerCase();
  const metadata = await resolveIpfsMetadata(gp.ipfsHash);
  const timestampNum = parseInt(gp.timestamp, 10) * 1000;

  return {
    id: gp.id,
    author: authorAddr,
    ipfsHash: gp.ipfsHash,
    caption: metadata.caption || 'Exploring Web3 social on Polygon Amoy! ⚡️',
    imageUrl: metadata.imageUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
    likesCount: parseInt(gp.likesCount || '0', 10),
    commentsCount: 0,
    hasLiked: false,
    timestamp: !isNaN(timestampNum) ? timestampNum : Date.now()
  };
}

export const theGraphService = {
  /**
   * Fetch real on-chain feed posts with pagination
   */
  async getFeedPosts(page = 0, pageSize = 15): Promise<Post[]> {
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

    try {
      const data = await executeGraphQuery<{ posts: GraphPost[] }>(query, {
        first: pageSize,
        skip: page * pageSize
      });

      if (!data?.posts || data.posts.length === 0) {
        return [];
      }

      return await Promise.all(data.posts.map(mapGraphPostToMobilePost));
    } catch (err) {
      console.warn('[TheGraphService] getFeedPosts failed:', err);
      return [];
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

      return {
        address: u.id,
        username: u.username ? `@${u.username}` : `@${u.id.slice(0, 6)}`,
        displayName: u.username || `${u.id.slice(0, 6)}...${u.id.slice(-4)}`,
        bio: 'Web3 Creator on Socio3 Polygon Amoy',
        avatarUrl: u.profileIpfsHash
          ? `${ENV.PINATA_GATEWAY_URL}/ipfs/${u.profileIpfsHash}`
          : `https://effigy.im/a/${u.id}.png`,
        followersCount: parseInt(u.followerCount || '0', 10),
        followingCount: parseInt(u.followingCount || '0', 10),
        totalTipsReceived: parseFloat(u.totalTipsReceived || '0')
      };
    } catch (err) {
      console.warn(`[TheGraphService] getUserProfile(${cleanAddr}) failed:`, err);
      return null;
    }
  }
};
