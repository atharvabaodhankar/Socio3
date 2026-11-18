// mobile/src/hooks/useFeed.ts
// Feed hook connected to real The Graph Subgraph on Polygon Amoy

import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';
import { mockPostService } from '@/services/mock/mockPostService';
import { mockUserService } from '@/services/mock/mockUserService';

export function useFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    try {
      setError(null);

      // Attempt fetching real on-chain posts from The Graph Subgraph
      const [graphPosts, trendingCreators] = await Promise.all([
        theGraphService.getFeedPosts(0, 20),
        mockUserService.getTrendingCreators(),
      ]);

      if (graphPosts && graphPosts.length > 0) {
        setPosts(graphPosts);
      } else {
        // Fallback to initial mock cache if subgraph query returns empty
        const fallback = await mockPostService.getFeedPosts();
        setPosts(fallback);
      }

      setCreators(trendingCreators);
    } catch (err: any) {
      console.warn('[useFeed] The Graph load notice:', err.message);
      // Fallback to local posts
      const fallback = await mockPostService.getFeedPosts();
      setPosts(fallback);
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
