import { useState, useEffect, useCallback } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getFollowingFeed, getAllPostsPaginated } from '../services/graphService';
import { getIPFSUrl, fetchPostMetadata } from '../config/pinata';
import { getMultiplePostStats } from '../services/firebaseService';
import { getMultiplePostSettings } from '../services/postSettingsService';

// Enrich Graph posts with IPFS content and Firebase social data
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
      } catch { /* Silent — use fallback imageUrl */ }

      return {
        id: parseInt(post.id),
        author: post.author.id,
        ipfsHash: post.ipfsHash,
        imageUrl,
        caption,
        timestamp: new Date(Number(post.timestamp) * 1000),
        likes: Number(post.likesCount),
        tips: parseFloat(post.tipsTotal || '0'), // POL on Amoy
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
  } catch { /* Firebase enrichment is non-critical */ }

  return enriched;
};

export const useFeed = () => {
  const { account, isConnected } = useWeb3();
  const [followingFeed, setFollowingFeed] = useState([]);
  const [allPostsFeed, setAllPostsFeed] = useState([]);
  const [hasFollowingUsers, setHasFollowingUsers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFeeds = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all posts feed — pure GraphQL, no eth_getLogs, no MetaMask RPC calls
      const allGraphPosts = await getAllPostsPaginated(0, 20);
      const allEnriched = await enrichGraphPosts(allGraphPosts);
      setAllPostsFeed(allEnriched);

      // Load following feed — 2 GraphQL queries vs. N previous RPC calls
      if (account && isConnected) {
        const { posts: followingPosts, hasFollowing } = await getFollowingFeed(account, 0, 20);
        const followingEnriched = await enrichGraphPosts(followingPosts);
        setFollowingFeed(followingEnriched);
        setHasFollowingUsers(hasFollowing);
      }
    } catch (err) {
      console.error('[useFeed] Error:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [account, isConnected]);

  useEffect(() => {
    loadFeeds();
  }, [loadFeeds]);

  return {
    followingFeed,
    allPostsFeed,
    hasFollowingUsers,
    loading,
    error,
    refreshFeeds: loadFeeds
  };
};