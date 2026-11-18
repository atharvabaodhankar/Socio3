import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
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
      const [feedPosts, trendingCreators] = await Promise.all([
        mockPostService.getFeedPosts(),
        mockUserService.getTrendingCreators(),
      ]);
      setPosts(feedPosts);
      setCreators(trendingCreators);
    } catch (err: any) {
      setError(err?.message || 'Failed to load feed');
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
    try {
      const result = await mockPostService.toggleLike(postId);
      setPosts((current) =>
        current.map((p) =>
          p.id === postId
            ? { ...p, hasLiked: result.hasLiked, likesCount: result.likesCount }
            : p
        )
      );
    } catch (err) {
      console.warn('Like failed:', err);
    }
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

