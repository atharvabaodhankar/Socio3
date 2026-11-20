// mobile/src/hooks/useFeed.ts
// Real Production Feed Hook for Socio3 Mobile (Ranked, Following, Trending & Recent)

import { useState, useEffect, useCallback, useRef } from 'react';
import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { FeedMode } from '@/types/feed';
import { feedRepository } from '@/repositories/feedRepository';
import { likeRepository } from '@/repositories/likeRepository';
import { useAuth } from '@/context/AuthContext';

const PAGE_SIZE = 15;

export function useFeed() {
  const { user, smartAccountAddress, account, smartAccountClient } = useAuth();
  const currentAddress = smartAccountAddress || user?.smartAccountAddress || account || user?.address || '';

  const [posts, setPosts] = useState<Post[]>([]);
  const [creators, setCreators] = useState<UserProfile[]>([]);
  const [feedMode, setFeedModeState] = useState<FeedMode>('for-you');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [hasFollowingUsers, setHasFollowingUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef<number>(0);
  const modeRef = useRef<FeedMode>(feedMode);
  modeRef.current = feedMode;

  /**
   * Primary feed loader for current mode & pagination
   */
  const loadFeed = useCallback(
    async (mode: FeedMode = modeRef.current, isRefresh = false) => {
      try {
        setError(null);
        if (isRefresh) {
          setRefreshing(true);
          pageRef.current = 0;
        } else {
          setLoading(true);
        }

        const currentPage = isRefresh ? 0 : pageRef.current;

        // Fetch posts, creators, and user liked posts in parallel
        const [postsResult, creatorsResult, userLikedIds] = await Promise.all([
          feedRepository.getFeedPosts(mode, currentAddress, currentPage, PAGE_SIZE),
          feedRepository.getCreators(20),
          currentAddress
            ? likeRepository.getUserLikedPostIds(currentAddress)
            : Promise.resolve(new Set<string>()),
        ]);

        if (mode === 'following' && currentAddress) {
          const followCheck = await feedRepository.getFollowingFeed(currentAddress, 0, 1);
          setHasFollowingUsers(followCheck.hasFollowing);
        }

        const reconciledPosts = postsResult.map((p) => ({
          ...p,
          hasLiked: userLikedIds.has(p.id) || Boolean(p.hasLiked),
        }));

        setPosts(reconciledPosts);
        setCreators(creatorsResult);
        setHasMore(postsResult.length >= PAGE_SIZE);

        // Telemetry: Log 'view' interactions for top 3 visible posts
        if (currentAddress && reconciledPosts.length > 0) {
          reconciledPosts.slice(0, 3).forEach((p) => {
            feedRepository.logInteraction(currentAddress, p.id, 'view').catch(() => {});
          });
        }
      } catch (err: any) {
        console.error('[useFeed] Error loading feed:', err?.message || err);
        setError(err?.message || 'Unable to sync with Socio3 feed. Check your connection.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentAddress]
  );

  // Initial load
  useEffect(() => {
    loadFeed(feedMode);
  }, [loadFeed, feedMode]);

  /**
   * Pull to refresh
   */
  const onRefresh = useCallback(() => {
    loadFeed(modeRef.current, true);
  }, [loadFeed]);

  /**
   * Switch feed mode (e.g. 'for-you' | 'following' | 'trending' | 'recent')
   */
  const setFeedMode = useCallback(
    (newMode: FeedMode) => {
      if (newMode === modeRef.current) return;
      setFeedModeState(newMode);
      modeRef.current = newMode;
      pageRef.current = 0;
      setPosts([]);
      setHasMore(true);
      loadFeed(newMode, false);
    },
    [loadFeed]
  );

  /**
   * Infinite scroll pagination: fetch next page
   */
  const loadMore = useCallback(async () => {
    if (loading || refreshing || loadingMore || !hasMore) return;

    try {
      setLoadingMore(true);
      const nextPage = pageRef.current + 1;
      const [nextPosts, userLikedIds] = await Promise.all([
        feedRepository.getFeedPosts(modeRef.current, currentAddress, nextPage, PAGE_SIZE),
        currentAddress
          ? likeRepository.getUserLikedPostIds(currentAddress)
          : Promise.resolve(new Set<string>()),
      ]);

      if (nextPosts.length === 0) {
        setHasMore(false);
        return;
      }

      const reconciledNext = nextPosts.map((p) => ({
        ...p,
        hasLiked: userLikedIds.has(p.id) || Boolean(p.hasLiked),
      }));

      setPosts((current) => {
        const existingIds = new Set(current.map((p) => p.id));
        const uniqueNext = reconciledNext.filter((p) => !existingIds.has(p.id));
        return [...current, ...uniqueNext];
      });

      pageRef.current = nextPage;
      setHasMore(nextPosts.length >= PAGE_SIZE);
    } catch (err) {
      console.warn('[useFeed] loadMore error:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [loading, refreshing, loadingMore, hasMore, currentAddress]);

  /**
   * Optimistic like handler with contract reconciliation
   */
  const handleLike = useCallback(
    async (postId: string) => {
      const targetPost = posts.find((p) => p.id === postId);
      if (!targetPost) return;
      const wasLiked = Boolean(targetPost?.hasLiked);

      // 1. Optimistic UI update
      setPosts((current) =>
        current.map((p) => {
          if (p.id !== postId) return p;
          const currentLikes = p.likesCount ?? 0;
          return {
            ...p,
            hasLiked: !wasLiked,
            likesCount: wasLiked ? Math.max(0, currentLikes - 1) : currentLikes + 1,
          };
        })
      );

      // 2. Dispatch to repository & log telemetry
      try {
        await likeRepository.toggleLike(
          postId,
          wasLiked,
          currentAddress,
          smartAccountClient,
          targetPost.author,
          {
            caption: targetPost.caption,
            imageUrl: targetPost.imageUrl,
          }
        );
      } catch (err) {
        // Rollback optimistic update on failure
        console.warn('[useFeed] handleLike error, rolling back:', err);
        setPosts((current) =>
          current.map((p) => {
            if (p.id !== postId) return p;
            const currentLikes = p.likesCount ?? 0;
            return {
              ...p,
              hasLiked: wasLiked,
              likesCount: wasLiked ? currentLikes + 1 : Math.max(0, currentLikes - 1),
            };
          })
        );
      }
    },
    [posts, currentAddress, smartAccountClient]
  );

  return {
    posts,
    creators,
    feedMode,
    setFeedMode,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    hasFollowingUsers,
    error,
    onRefresh,
    loadMore,
    handleLike,
    retry: () => loadFeed(modeRef.current, true),
  };
}
