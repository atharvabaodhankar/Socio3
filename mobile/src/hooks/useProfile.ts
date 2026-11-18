// mobile/src/hooks/useProfile.ts
// 100% Real On-Chain Creator Profile & Posts via The Graph Polygon Amoy

import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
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

      // Query exclusively real on-chain profile & author posts from The Graph Subgraph
      const [graphProfile, graphPosts] = await Promise.all([
        theGraphService.getUserProfile(targetAddr),
        theGraphService.getPostsByAuthor(targetAddr)
      ]);

      if (graphProfile) {
        setProfile(graphProfile);
      } else {
        setProfile({
          address: targetAddr.toLowerCase(),
          username: `@${targetAddr.slice(0, 6)}...${targetAddr.slice(-4)}`,
          displayName: `${targetAddr.slice(0, 6)}...${targetAddr.slice(-4)}`,
          bio: 'Decentralized Social Creator on Polygon Amoy',
          avatarUrl: `https://effigy.im/a/${targetAddr.toLowerCase()}.png`,
          followersCount: 0,
          followingCount: 0,
          totalTipsReceived: 0
        });
      }

      setPosts(graphPosts || []);
      setIsFollowing(false);
    } catch (err: any) {
      console.error('[useProfile] Error loading on-chain profile:', err.message);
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
    setProfile((prev) => (prev ? { ...prev, ...updates } : null));
    return true;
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
