import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { mockPostService } from '@/services/mock/mockPostService';
import { mockUserService } from '@/services/mock/mockUserService';

export type ExploreTab = 'trending' | 'tipped' | 'recent';

export function useExplore() {
  const [activeTab, setActiveTab] = useState<ExploreTab>('trending');
  const [posts, setPosts] = useState<Post[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (tab: ExploreTab) => {
    try {
      const [explorePosts, trendingCreators] = await Promise.all([
        mockPostService.getExplorePosts(tab),
        mockUserService.getTrendingCreators(),
      ]);
      setPosts(explorePosts);
      setCreators(trendingCreators);
    } catch (err) {
      console.warn('Explore load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadData(activeTab);
  }, [activeTab, loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(activeTab);
  }, [activeTab, loadData]);

  return {
    activeTab,
    setActiveTab,
    posts,
    creators,
    loading,
    refreshing,
    onRefresh,
  };
}

