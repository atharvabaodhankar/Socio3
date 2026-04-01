import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { useContracts } from './useContracts';
import { isFollowing as checkFollowInGraph, getUserStats } from '../services/graphService';

export const useFollow = (userAddress) => {
  const { account, isConnected } = useWeb3();
  const { followUser, unfollowUser, socialContract } = useContracts();
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Check follow status when component mounts or dependencies change
  useEffect(() => {
    if (userAddress) {
      loadFollowData();
    }
  }, [userAddress, account, isConnected]);

  const loadFollowData = async () => {
    if (!userAddress) return;

    try {
      // 1. Check if current user follows this profile (The Graph)
      if (account && isConnected && userAddress.toLowerCase() !== account.toLowerCase()) {
        const following = await checkFollowInGraph(account, userAddress);
        setIsFollowingUser(following);
      } else {
        setIsFollowingUser(false);
      }

      // 2. Get total follower count (The Graph)
      const stats = await getUserStats(userAddress);
      setFollowerCount(Number(stats.followerCount));
    } catch (error) {
      console.error('[useFollow] Error loading follow data from Graph:', error);
    }
  };

  const toggleFollow = async () => {
    if (!isConnected || !account || !userAddress || userAddress.toLowerCase() === account.toLowerCase() || loading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (isFollowingUser) {
        await unfollowUser(userAddress);
        setIsFollowingUser(false);
        setFollowerCount(prev => Math.max(0, prev - 1));
      } else {
        await followUser(userAddress);
        setIsFollowingUser(true);
        setFollowerCount(prev => prev + 1);
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
      setError(error.message);
      
      // Revert optimistic update
      setIsFollowingUser(isFollowingUser);
      loadFollowData(); // Sync back with Graph
      
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const canFollow = isConnected && account && userAddress && userAddress.toLowerCase() !== account.toLowerCase();

  return {
    isFollowingUser,
    followerCount,
    loading,
    error,
    toggleFollow,
    canFollow,
    refreshFollowData: loadFollowData
  };
};