// mobile/src/hooks/useFeed.ts
// 100% Real On-Chain Feed & Creators from The Graph Polygon Amoy

import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';

export function useFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      setError(null);

      // Query exclusively real on-chain data from The Graph Subgraph
      const [graphPosts, realCreators] = await Promise.all([
        theGraphService.getFeedPosts(0, 30),
        theGraphService.getCreators(20),
      ]);

      setPosts(graphPosts);
      setCreators(realCreators);
    } catch (err: any) {
      console.error('[useFeed] Error loading on-chain feed:', err.message);
      setError(err?.message || 'Unable to sync with Polygon Amoy subgraph');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadFeed();
  }, [loadFeed]);

  const handleLike = useCallback(async (postId: string) => {
    // Optimistic toggle
    setPosts((current) =>
      current.map((p) => {
        if (p.id !== postId) return p;
        const currentLikes = p.likesCount ?? 0;
        return {
          ...p,
          hasLiked: !p.hasLiked,
          likesCount: p.hasLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1,
        };
      })
    );
  }, []);

  return {
    posts,
    creators,
    loading,
    refreshing,
    error,
    onRefresh,
    handleLike,
  };
}
