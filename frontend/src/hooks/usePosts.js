import { useState, useEffect } from 'react';
import { getIPFSUrl, fetchPostMetadata } from '../config/pinata';
import { getAllPostsPaginated, getPostsByAuthor } from '../services/graphService';
import { getMultiplePostStats } from '../services/firebaseService';
import { getMultiplePostSettings } from '../services/postSettingsService';

// Helper — enrich raw Graph posts with IPFS content + Firebase social data
export const enrichPosts = async (graphPosts) => {
  if (!graphPosts || graphPosts.length === 0) return [];

  const enriched = await Promise.all(
    graphPosts.map(async (post) => {
      let caption = '';
      let imageUrl = getIPFSUrl(post.ipfsHash);

      try {
        const metadata = await fetchPostMetadata(post.ipfsHash);
        if (metadata) {
          if (metadata.isDirectImage) {
            imageUrl = metadata.imageUrl;
          } else {
            caption = metadata.caption || metadata.description || '';
            imageUrl = metadata.imageUrl || getIPFSUrl(
              metadata.image?.replace('ipfs://', '') || post.ipfsHash
            );
          }
        }
      } catch (err) {
        console.warn('[usePosts] IPFS metadata fetch failed for', post.id);
      }

      return {
        id: parseInt(post.id),
        author: post.author.id,
        ipfsHash: post.ipfsHash,
        imageUrl,
        caption,
        timestamp: new Date(Number(post.timestamp) * 1000),
        // Likes from The Graph are the on-chain source of truth
        likes: Number(post.likesCount),
        // Tips are in POL on Polygon Amoy (weiToPol conversion done in mapping.ts)
        tips: parseFloat(post.tipsTotal || '0'),
        commentCount: 0,
        allowComments: true,
        showLikeCount: true,
        // Profile data available directly from Graph (no extra RPC call needed)
        authorUsername: post.author.username || null,
        authorProfileHash: post.author.profileIpfsHash || null,
        followerCount: Number(post.author.followerCount || 0),
      };
    })
  );

  // Merge Firebase data: comment counts + post settings (allowComments, showLikeCount)
  try {
    const postIds = enriched.map(p => p.id);
    const [socialStats, postSettings] = await Promise.all([
      getMultiplePostStats(postIds),
      getMultiplePostSettings(enriched)
    ]);

    enriched.forEach(post => {
      const stats = socialStats[post.id];
      const settings = postSettings[post.id];

      if (stats) {
        post.commentCount = stats.comments || 0;
        // NOTE: on-chain likes from The Graph are source of truth.
        // Firebase 'likes' field is a legacy duplicate — NOT overriding here.
      }

      if (settings) {
        post.allowComments = settings.allowComments;
        post.showLikeCount = settings.showLikeCount;
      }
    });
  } catch (err) {
    console.error('[usePosts] Firebase enrichment failed:', err);
  }

  return enriched;
};

export const usePosts = (authorAddress = null, orderBy = 'timestamp', orderDirection = 'desc') => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const PAGE_SIZE = 20;

  const fetchPosts = async (pageNum = 0, append = false) => {
    try {
      setLoading(true);
      setError(null);

      // Fetch from The Graph — no eth_getLogs, no provider needed for reads
      const graphPosts = authorAddress
        ? await getPostsByAuthor(authorAddress, pageNum, PAGE_SIZE)
        : await getAllPostsPaginated(pageNum, PAGE_SIZE, orderBy, orderDirection);

      if (graphPosts.length < PAGE_SIZE) {
        setHasMore(false);
      }

      const enrichedPosts = await enrichPosts(graphPosts);

      if (append) {
        setPosts(prev => [...prev, ...enrichedPosts]);
      } else {
        setPosts(enrichedPosts);
      }
    } catch (err) {
      console.error('[usePosts] Error:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (loading || !hasMore) return;
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchPosts(nextPage, true);
  };

  const refetch = () => {
    setPage(0);
    setHasMore(true);
    fetchPosts(0, false);
  };

  useEffect(() => {
    setPosts([]);
    setPage(0);
    setHasMore(true);
    setError(null);
    fetchPosts(0, false);
  }, [authorAddress, orderBy, orderDirection]);

  return {
    posts,
    loading,
    error,
    hasMore,
    loadMore,
    refetch
  };
};