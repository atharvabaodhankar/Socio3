// mobile/src/hooks/useExplore.ts
// Real On-Chain & Algorithmic Explore Data Hook for Socio3 Mobile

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
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (tab: ExploreTab) => {
    try {
      setError(null);
      const [explorePosts, topCreators] = await Promise.all([
        exploreRepository.getExplorePosts(tab),
        exploreRepository.getTopCreators(20),
      ]);
      setPosts(explorePosts);
      setCreators(topCreators);
    } catch (err: any) {
      console.warn('[useExplore] Subgraph/Backend load error:', err.message);
      setError('Unable to load explore posts. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadData(activeTab);
  }, [activeTab, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData(activeTab);
  }, [activeTab, loadData]);

  const retry = useCallback(async () => {
    setLoading(true);
    await loadData(activeTab);
  }, [activeTab, loadData]);

  return {
    activeTab,
    setActiveTab,
    posts,
    creators,
    loading,
    refreshing,
    error,
    onRefresh,
    retry,
  };
}
