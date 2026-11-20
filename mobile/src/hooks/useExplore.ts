// mobile/src/hooks/useExplore.ts
// 100% Real On-Chain Explore Data from The Graph Polygon Amoy

import { useState, useEffect, useCallback } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { exploreRepository } from '@/repositories/exploreRepository';

export type ExploreTab = 'trending' | 'tipped' | 'recent';

export function useExplore() {
  const [activeTab, setActiveTab] = useState<ExploreTab>('trending');
  const [posts, setPosts] = useState<Post[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (tab: ExploreTab) => {
    try {
      // Query through explore repository
      const [explorePosts, realCreators] = await Promise.all([
        exploreRepository.getExplorePosts(tab),
        exploreRepository.getTopCreators(15),
      ]);
      setPosts(explorePosts);
      setCreators(realCreators);
    } catch (err: any) {
      console.error('[useExplore] Subgraph error:', err.message);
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
