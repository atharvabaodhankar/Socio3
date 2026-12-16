// mobile/src/hooks/useSocialInteractions.ts
// Reusable Social Interactions Hook for Posts (Like, Unlike, Count, and Optimistic UI with Rollback)
// Matches frontend/src/hooks/useSocialInteractions.js behavior

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { likeRepository } from '@/repositories/likeRepository';

export interface UseSocialInteractionsOptions {
  initialLiked?: boolean;
  initialLikesCount?: number;
  postAuthor?: string;
  caption?: string;
  imageUrl?: string;
}

export function useSocialInteractions(
  postId: string,
  options: UseSocialInteractionsOptions = {}
) {
  const { user, smartAccountClient } = useAuth();
  const currentAddress = user?.address || smartAccountClient?.account?.address || '';

  const [isLiked, setIsLiked] = useState<boolean>(Boolean(options.initialLiked));
  const [likesCount, setLikesCount] = useState<number>(options.initialLikesCount ?? 0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Sync state if options change from parent
  useEffect(() => {
    if (typeof options.initialLiked === 'boolean') {
      setIsLiked(options.initialLiked);
    }
  }, [options.initialLiked]);

  useEffect(() => {
    if (typeof options.initialLikesCount === 'number') {
      setLikesCount(options.initialLikesCount);
    }
  }, [options.initialLikesCount]);

  /**
   * Fetch verified on-chain & Firestore status
   */
  const checkLikeStatus = useCallback(async () => {
    if (!postId || !currentAddress) return;

    try {
      const [liked, count] = await Promise.all([
        likeRepository.hasLiked(postId, currentAddress),
        likeRepository.getLikesCount(postId),
      ]);

      if (isMountedRef.current) {
        setIsLiked(liked);
        if (count > 0 || !options.initialLikesCount) {
          setLikesCount(count);
        }
      }
    } catch (err: any) {
      console.warn(`[useSocialInteractions] checkLikeStatus error for #${postId}:`, err);
    }
  }, [postId, currentAddress, options.initialLikesCount]);

  useEffect(() => {
    checkLikeStatus();
  }, [checkLikeStatus]);

  /**
   * Toggle Like/Unlike with instant optimistic UI and safe rollback on error
   */
  const toggleLike = useCallback(async () => {
    if (!postId || loading) return;

    if (!smartAccountClient) {
      setError('Please sign in to like posts.');
      return;
    }

    const previousLiked = isLiked;
    const previousCount = likesCount;
    const nextLiked = !previousLiked;
    const nextCount = nextLiked ? previousCount + 1 : Math.max(0, previousCount - 1);

    // 1. Optimistic UI update
    setIsLiked(nextLiked);
    setLikesCount(nextCount);
    setError(null);
    setLoading(true);

    try {
      await likeRepository.toggleLike(
        postId,
        previousLiked,
        currentAddress,
        smartAccountClient,
        options.postAuthor,
        {
          caption: options.caption,
          imageUrl: options.imageUrl,
        }
      );
    } catch (err: any) {
      // 2. Rollback on failure
      console.warn(`[useSocialInteractions] toggleLike failed for #${postId}, rolling back:`, err);
      if (isMountedRef.current) {
        setIsLiked(previousLiked);
        setLikesCount(previousCount);
        setError(err?.message || 'Failed to update like status');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [
    postId,
    loading,
    smartAccountClient,
    isLiked,
    likesCount,
    currentAddress,
    options.postAuthor,
    options.caption,
    options.imageUrl,
  ]);

  return {
    isLiked,
    likesCount,
    loading,
    error,
    toggleLike,
    checkLikeStatus,
  };
}

