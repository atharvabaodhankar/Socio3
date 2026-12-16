// mobile/src/hooks/useProfile.ts
// Real Creator Profile & Posts Hook via The Graph and Polygon Amoy Contracts

import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { profileRepository } from '@/repositories/profileRepository';
import { followRepository } from '@/repositories/followRepository';
import { useAuth } from '@/context/AuthContext';
import { SaveProfileResult } from '@/services/profileService';

export interface SaveProfileInput {
  username: string;
  displayName?: string;
  bio?: string;
  avatarUri?: string;
}

export function useProfile(addressOrUsername?: string) {
  const { user, smartAccountAddress, account, smartAccountClient } = useAuth();
  const currentAddress = smartAccountAddress || user?.smartAccountAddress || account || user?.address || '';

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const isSelf =
        !addressOrUsername ||
        (currentAddress && addressOrUsername.toLowerCase() === currentAddress.toLowerCase());
      setIsOwnProfile(Boolean(isSelf));

      const targetAddr = isSelf ? currentAddress : addressOrUsername;
      if (!targetAddr) {
        setLoading(false);
        return;
      }

      // Query profile, posts, and follow state in parallel
      const [fetchedProfile, graphPosts] = await Promise.all([
        profileRepository.getProfile(targetAddr),
        profileRepository.getPostsByAuthor(targetAddr),
      ]);

      if (fetchedProfile) {
        setProfile(fetchedProfile);
        setHasProfile(Boolean(fetchedProfile.exists));
      } else {
        setProfile({
          address: targetAddr.toLowerCase(),
          username: `@${targetAddr.slice(0, 6)}...${targetAddr.slice(-4)}`,
          displayName: `${targetAddr.slice(0, 6)}...${targetAddr.slice(-4)}`,
          bio: 'Decentralized Social Creator on Polygon Amoy',
          avatarUrl: `https://effigy.im/a/${targetAddr.toLowerCase()}.png`,
          followersCount: 0,
          followingCount: 0,
          totalTipsReceived: 0,
          exists: false,
        });
        setHasProfile(false);
      }

      setPosts(graphPosts || []);

      // Check on-chain follow status if viewing another user's profile
      if (!isSelf && currentAddress && targetAddr) {
        const following = await followRepository.isFollowing(currentAddress, targetAddr);
        setIsFollowing(following);
      } else {
        setIsFollowing(false);
      }
    } catch (err: any) {
      console.error('[useProfile] Error loading profile:', err?.message || err);
      setError(err?.message || 'Failed to load profile from Polygon Amoy');
    } finally {
      setLoading(false);
    }
  }, [addressOrUsername, currentAddress]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  /**
   * Gasless follow/unfollow toggle with optimistic UI update and on-chain reconciliation
   */
  const handleToggleFollow = async () => {
    if (!profile || isOwnProfile || !smartAccountClient) return;
    const previousFollowing = isFollowing;
    const nextFollowing = !isFollowing;

    // 1. Optimistic update
    setIsFollowing(nextFollowing);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            followersCount: nextFollowing
              ? prev.followersCount + 1
              : Math.max(0, prev.followersCount - 1),
          }
        : null
    );

    // 2. Execute on-chain transaction via Pimlico
    try {
      setFollowLoading(true);
      await followRepository.toggleFollow(
        currentAddress,
        profile.address,
        previousFollowing,
        smartAccountClient
      );
    } catch (err) {
      console.warn('[useProfile] Toggle follow transaction reverted:', err);
      // Rollback on error
      setIsFollowing(previousFollowing);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              followersCount: previousFollowing
                ? prev.followersCount + 1
                : Math.max(0, prev.followersCount - 1),
            }
          : null
      );
    } finally {
      setFollowLoading(false);
    }
  };

  /**
   * Validate username availability against on-chain ProfileContract
   */
  const validateUsername = useCallback(
    async (username: string): Promise<boolean> => {
      const clean = username.trim().replace(/^@/, '');
      if (clean.length < 3 || clean.length > 20) return false;
      // If it matches user's current username, it's valid
      if (profile?.username && clean === profile.username.replace(/^@/, '')) {
        return true;
      }
      return profileRepository.isUsernameAvailable(clean);
    },
    [profile]
  );

  /**
   * Save or update profile on-chain with IPFS metadata upload
   */
  const handleSaveProfile = async (input: SaveProfileInput): Promise<SaveProfileResult> => {
    if (!smartAccountClient) {
      return { success: false, error: 'Smart account is not connected or initialized' };
    }

    try {
      setSaving(true);
      let avatarUrl = profile?.avatarUrl || '';

      // If user picked a local image, upload to IPFS first
      if (input.avatarUri && (input.avatarUri.startsWith('file://') || input.avatarUri.startsWith('content://') || input.avatarUri.startsWith('data:'))) {
        const uploadRes = await profileRepository.uploadAvatar(input.avatarUri);
        if (uploadRes.success && uploadRes.ipfsHash) {
          avatarUrl = uploadRes.ipfsHash;
        }
      }

      const res = await profileRepository.saveProfile(
        smartAccountClient,
        {
          username: input.username,
          displayName: input.displayName || input.username,
          bio: input.bio || '',
          avatarUrl,
        },
        !hasProfile
      );

      if (res.success) {
        await loadProfile();
      }

      return res;
    } catch (err: any) {
      return { success: false, error: err?.message || 'Profile save transaction failed' };
    } finally {
      setSaving(false);
    }
  };

  return {
    profile,
    posts,
    loading,
    saving,
    isFollowing,
    followLoading,
    isOwnProfile,
    hasProfile,
    error,
    handleToggleFollow,
    handleSaveProfile,
    validateUsername,
    reloadProfile: loadProfile,
  };
}
