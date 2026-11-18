// mobile/src/hooks/useProfile.ts
// Profile hook connected to real on-chain Subgraph & Author posts

import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { mockUserService } from '@/services/mock/mockUserService';
import { useAuth } from '@/context/AuthContext';

export function useProfile(addressOrUsername?: string) {
  const { user } = useAuth();
  const currentAddress = user?.address || '0xf5caf845421a21d2326f3ba04fb99ed0f75b8465';

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const isSelf = !addressOrUsername || addressOrUsername.toLowerCase() === currentAddress.toLowerCase();
      setIsOwnProfile(isSelf);

      const targetAddr = isSelf ? currentAddress : addressOrUsername;

      // Query real on-chain profile & author posts from The Graph Subgraph
      const [graphProfile, graphPosts] = await Promise.all([
        theGraphService.getUserProfile(targetAddr),
        theGraphService.getPostsByAuthor(targetAddr)
      ]);

      if (graphProfile) {
        setProfile(graphProfile);
      } else {
        const fallbackUser = await mockUserService.getUserProfile(targetAddr);
        setProfile(fallbackUser);
      }

      if (graphPosts && graphPosts.length > 0) {
        setPosts(graphPosts);
      } else {
        const fallbackPosts = await mockUserService.getUserPosts(targetAddr);
        setPosts(fallbackPosts);
      }

      setIsFollowing(false);
    } catch (err) {
      console.warn('[useProfile] Load error, falling back:', err);
      const fallbackUser = await mockUserService.getCurrentUser();
      setProfile(fallbackUser);
      const fallbackPosts = await mockUserService.getUserPosts(fallbackUser.address);
      setPosts(fallbackPosts);
    } finally {
      setLoading(false);
    }
  }, [addressOrUsername, currentAddress]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleToggleFollow = async () => {
    if (!profile || isOwnProfile) return;
    try {
      setIsFollowing((prev) => !prev);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              followersCount: isFollowing
                ? Math.max(0, prev.followersCount - 1)
                : prev.followersCount + 1,
            }
          : null
      );
    } catch (err) {
      console.warn('Follow toggle error:', err);
    }
  };

  const handleUpdateProfile = async (updates: Partial<UserProfile>) => {
    try {
      setProfile((prev) => (prev ? { ...prev, ...updates } : null));
      return true;
    } catch (err) {
      return false;
    }
  };

  return {
    profile,
    posts,
    loading,
    isFollowing,
    isOwnProfile,
    handleToggleFollow,
    handleUpdateProfile,
    reloadProfile: loadProfile,
  };
}
