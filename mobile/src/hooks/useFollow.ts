// mobile/src/hooks/useFollow.ts
// Reusable Follow/Unfollow Hook for Socio3 Mobile
// Matches frontend/src/hooks/useFollow.js behavior

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { followRepository } from '@/repositories/followRepository';

export interface UseFollowOptions {
  initialFollowing?: boolean;
  initialFollowerCount?: number;
}

export function useFollow(targetUserAddress: string, options: UseFollowOptions = {}) {
  const { user, smartAccountClient, isAuthenticated } = useAuth();
  const currentAddress = user?.address || smartAccountClient?.account?.address || '';

  const [isFollowingUser, setIsFollowingUser] = useState<boolean>(Boolean(options.initialFollowing));
  const [followerCount, setFollowerCount] = useState<number>(options.initialFollowerCount ?? 0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const canFollow = Boolean(
    isAuthenticated &&
      currentAddress &&
      targetUserAddress &&
      currentAddress.toLowerCase() !== targetUserAddress.toLowerCase()
  );

  /**
   * Fetch verified follow status & follower count from on-chain & The Graph
   */
  const loadFollowData = useCallback(async () => {
    if (!targetUserAddress) return;

    try {
      const [following, count] = await Promise.all([
        currentAddress && canFollow
          ? followRepository.isFollowing(currentAddress, targetUserAddress)
          : Promise.resolve(false),
        followRepository.getFollowerCount(targetUserAddress),
      ]);

      if (isMountedRef.current) {
        setIsFollowingUser(following);
        if (count > 0 || options.initialFollowerCount === undefined) {
          setFollowerCount(count);
        }
      }
    } catch (err: any) {
      console.warn(`[useFollow] Error loading follow data for ${targetUserAddress}:`, err);
    }
  }, [targetUserAddress, currentAddress, canFollow, options.initialFollowerCount]);

  useEffect(() => {
    loadFollowData();
  }, [loadFollowData]);

  /**
   * Gasless follow / unfollow toggle with instant optimistic UI and safe rollback
   */
  const toggleFollow = useCallback(async () => {
    if (!canFollow || loading) return;

    if (!smartAccountClient) {
      setError('Please connect your smart account to follow.');
      return;
    }

    const previousFollowing = isFollowingUser;
    const previousCount = followerCount;
    const nextFollowing = !previousFollowing;
    const nextCount = nextFollowing ? previousCount + 1 : Math.max(0, previousCount - 1);

    // 1. Optimistic UI update
    setIsFollowingUser(nextFollowing);
    setFollowerCount(nextCount);
    setError(null);
    setLoading(true);

    try {
      await followRepository.toggleFollow(
        currentAddress,
        targetUserAddress,
        previousFollowing,
        smartAccountClient
      );
    } catch (err: any) {
      // 2. Rollback on failure
      console.warn(`[useFollow] toggleFollow error for ${targetUserAddress}, rolling back:`, err);
      if (isMountedRef.current) {
        setIsFollowingUser(previousFollowing);
        setFollowerCount(previousCount);
        setError(err?.message || 'Transaction failed on-chain.');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [
    canFollow,
    loading,
    smartAccountClient,
    isFollowingUser,
    followerCount,
    currentAddress,
    targetUserAddress,
  ]);

  return {
    isFollowingUser,
    followerCount,
    loading,
    error,
    toggleFollow,
    canFollow,
    refreshFollowData: loadFollowData,
  };
}
