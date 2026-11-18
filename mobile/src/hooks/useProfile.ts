import { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { mockUserService } from '@/services/mock/mockUserService';

export function useProfile(addressOrUsername?: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const currentUser = await mockUserService.getCurrentUser();

      let targetProfile: UserProfile | null = null;
      if (!addressOrUsername || addressOrUsername.toLowerCase() === currentUser.address.toLowerCase()) {
        targetProfile = currentUser;
        setIsOwnProfile(true);
      } else {
        targetProfile = await mockUserService.getUserProfile(addressOrUsername);
        setIsOwnProfile(false);
      }

      if (targetProfile) {
        setProfile(targetProfile);
        const userPosts = await mockUserService.getUserPosts(targetProfile.address);
        setPosts(userPosts);
        setIsFollowing(mockUserService.isFollowing(targetProfile.address));
      }
    } catch (err) {
      console.warn('Profile load error:', err);
    } finally {
      setLoading(false);
    }
  }, [addressOrUsername]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleToggleFollow = async () => {
    if (!profile || isOwnProfile) return;
    try {
      const result = await mockUserService.toggleFollow(profile.address);
      setIsFollowing(result.isFollowing);
      setProfile((prev) =>
        prev ? { ...prev, followersCount: result.newFollowerCount } : null
      );
    } catch (err) {
      console.warn('Follow toggle error:', err);
    }
  };

  const handleUpdateProfile = async (updates: Partial<UserProfile>) => {
    try {
      const updated = await mockUserService.updateProfile(updates);
      setProfile(updated);
      return true;
    } catch (err) {
      console.warn('Profile update error:', err);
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

