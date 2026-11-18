/**
 * ============================================================================
 * TEMPORARY MOCK USER SERVICE (PHASE 3)
 * ============================================================================
 */

import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { MOCK_CURRENT_USER, MOCK_CREATORS, MOCK_POSTS } from './mockData';

class MockUserService {
  private currentUser: UserProfile = { ...MOCK_CURRENT_USER };
  private creators: UserProfile[] = [...MOCK_CREATORS];
  private followingSet: Set<string> = new Set(['0x31586ddDC7d8fb5980460A4FA5297671ffeEFF0E']);

  async getCurrentUser(): Promise<UserProfile> {
    await this.delay(200);
    return { ...this.currentUser };
  }

  async getUserProfile(addressOrUsername: string): Promise<UserProfile | null> {
    await this.delay(250);
    const target = addressOrUsername.toLowerCase();
    const found = this.creators.find(
      (c) =>
        c.address.toLowerCase() === target ||
        c.username.toLowerCase() === target ||
        c.username.toLowerCase() === target.replace('@', '')
    );
    return found ? { ...found } : null;
  }

  async getUserPosts(authorAddress: string): Promise<Post[]> {
    await this.delay(250);
    return MOCK_POSTS.filter(
      (p) => p.author.toLowerCase() === authorAddress.toLowerCase()
    );
  }

  async getTrendingCreators(): Promise<UserProfile[]> {
    await this.delay(300);
    return [...this.creators];
  }

  async searchUsers(query: string): Promise<UserProfile[]> {
    await this.delay(250);
    const q = query.trim().toLowerCase().replace('@', '');
    if (!q) return [];
    return this.creators.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        (c.displayName && c.displayName.toLowerCase().includes(q)) ||
        c.address.toLowerCase().includes(q)
    );
  }

  async searchPosts(query: string): Promise<Post[]> {
    await this.delay(300);
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return MOCK_POSTS.filter(
      (p) =>
        (p.caption && p.caption.toLowerCase().includes(q)) ||
        p.author.toLowerCase().includes(q)
    );
  }

  async toggleFollow(targetAddress: string): Promise<{ isFollowing: boolean; newFollowerCount: number }> {
    await this.delay(250);
    const isCurrentlyFollowing = this.followingSet.has(targetAddress.toLowerCase());

    if (isCurrentlyFollowing) {
      this.followingSet.delete(targetAddress.toLowerCase());
      this.currentUser.followingCount = Math.max(0, this.currentUser.followingCount - 1);
    } else {
      this.followingSet.add(targetAddress.toLowerCase());
      this.currentUser.followingCount += 1;
    }

    const creator = this.creators.find(
      (c) => c.address.toLowerCase() === targetAddress.toLowerCase()
    );
    if (creator) {
      creator.followersCount += isCurrentlyFollowing ? -1 : 1;
    }

    return {
      isFollowing: !isCurrentlyFollowing,
      newFollowerCount: creator ? creator.followersCount : 0,
    };
  }

  isFollowing(targetAddress: string): boolean {
    return this.followingSet.has(targetAddress.toLowerCase());
  }

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
    await this.delay(400);
    this.currentUser = {
      ...this.currentUser,
      ...updates,
    };
    return { ...this.currentUser };
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const mockUserService = new MockUserService();

