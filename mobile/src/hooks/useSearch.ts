import { useState, useEffect } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { mockUserService } from '@/services/mock/mockUserService';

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
        if (activeTab === 'users') {
          const users = await mockUserService.searchUsers(trimmed);
          setUserResults(users);
        } else {
          const posts = await mockUserService.searchPosts(trimmed);
          setPostResults(posts);
        }
      } catch (err) {
        console.warn('Search error:', err);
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

