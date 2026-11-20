// mobile/src/hooks/useSearch.ts
// 100% Real On-Chain Search for Creators & Posts via The Graph Subgraph

import { useState, useEffect } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { searchRepository } from '@/repositories/searchRepository';

export type SearchTab = 'users' | 'posts';

export function useSearch() {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('users');
  const [userResults, setUserResults] = useState<UserProfile[]>([]);
  const [postResults, setPostResults] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setUserResults([]);
      setPostResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { users, posts } = await searchRepository.search(trimmed);
        setUserResults(users);
        setPostResults(posts);
      } catch (err: any) {
        console.error('[useSearch] Subgraph search error:', err.message);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, activeTab]);

  return {
    query,
    setQuery,
    activeTab,
    setActiveTab,
    userResults,
    postResults,
    loading,
    clearSearch: () => {
      setQuery('');
      setUserResults([]);
      setPostResults([]);
    },
  };
}
