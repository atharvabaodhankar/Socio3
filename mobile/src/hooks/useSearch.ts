// mobile/src/hooks/useSearch.ts
// Real On-Chain & Platform Search Hook with 350ms Debounce

import { useState, useEffect, useCallback, useRef } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { searchRepository } from '@/repositories/searchRepository';

export type SearchTab = 'users' | 'posts';

export const SEARCH_SUGGESTIONS = [
  '#web3',
  '#crypto',
  '#amoy',
  '#polygon',
  '#erc4337',
  '#sparks',
  'atharva',
  'tejas',
];

export function useSearch() {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('users');
  const [userResults, setUserResults] = useState<UserProfile[]>([]);
  const [postResults, setPostResults] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debounceTimerRef = useRef<any>(null);
  const activeRequestRef = useRef<string>('');

  const executeSearch = useCallback(
    async (searchTerm: string, tab: SearchTab) => {
      const clean = searchTerm.trim();
      if (!clean) {
        setUserResults([]);
        setPostResults([]);
        setLoading(false);
        setError(null);
        return;
      }

      const requestId = `${clean}_${tab}_${Date.now()}`;
      activeRequestRef.current = requestId;

      try {
        setLoading(true);
        setError(null);

        if (tab === 'users') {
          const users = await searchRepository.searchUsers(clean, 20);
          if (activeRequestRef.current === requestId) {
            setUserResults(users);
          }
        } else {
          const posts = await searchRepository.searchPosts(clean, 25);
          if (activeRequestRef.current === requestId) {
            setPostResults(posts);
          }
        }
      } catch (err: any) {
        if (activeRequestRef.current === requestId) {
          console.warn('[useSearch] Search execution error:', err.message);
          setError('Failed to fetch search results. Please try again.');
        }
      } finally {
        if (activeRequestRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const clean = query.trim();
    if (!clean) {
      setUserResults([]);
      setPostResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    debounceTimerRef.current = setTimeout(() => {
      executeSearch(clean, activeTab);
    }, 350);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, activeTab, executeSearch]);

  const clearSearch = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setQuery('');
    setUserResults([]);
    setPostResults([]);
    setLoading(false);
    setError(null);
  }, []);

  const retrySearch = useCallback(() => {
    if (query.trim()) {
      executeSearch(query.trim(), activeTab);
    }
  }, [query, activeTab, executeSearch]);

  return {
    query,
    setQuery,
    activeTab,
    setActiveTab,
    userResults,
    postResults,
    loading,
    error,
    searchSuggestions: SEARCH_SUGGESTIONS,
    clearSearch,
    retrySearch,
  };
}
