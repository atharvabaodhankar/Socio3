// mobile/src/repositories/followRepository.ts
// Follow Interaction Repository Interface & Implementation for Socio3 Mobile

import { FollowState } from '@/types/social';
import { followService, FollowOperationResult } from '@/services/followService';

export interface IFollowRepository {
  isFollowing(follower: string, followed: string): Promise<boolean>;
  getFollowerCount(userAddress: string): Promise<number>;
  getFollowingCount(userAddress: string): Promise<number>;
  getFollowingList(followerAddress: string): Promise<string[]>;
  followUser(smartAccountClient: any, targetAddress: string): Promise<FollowOperationResult>;
  unfollowUser(smartAccountClient: any, targetAddress: string): Promise<FollowOperationResult>;
  toggleFollow(
    followerAddress: string,
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState>;
}

export class FollowRepository implements IFollowRepository {
  async isFollowing(follower: string, followed: string): Promise<boolean> {
    return followService.isFollowing(follower, followed);
  }

  async getFollowerCount(userAddress: string): Promise<number> {
    return followService.getFollowerCount(userAddress);
  }

  async getFollowingCount(userAddress: string): Promise<number> {
    return followService.getFollowingCount(userAddress);
  }

  async getFollowingList(followerAddress: string): Promise<string[]> {
    return followService.getFollowingList(followerAddress);
  }

  async followUser(smartAccountClient: any, targetAddress: string): Promise<FollowOperationResult> {
    return followService.followUser(smartAccountClient, targetAddress);
  }

  async unfollowUser(smartAccountClient: any, targetAddress: string): Promise<FollowOperationResult> {
    return followService.unfollowUser(smartAccountClient, targetAddress);
  }

  async toggleFollow(
    followerAddress: string,
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState> {
    if (!smartAccountClient) {
      throw new Error('Please connect your smart account to follow creators.');
    }

    if (currentFollowing) {
      const res = await this.unfollowUser(smartAccountClient, followedAddress);
      if (!res.success) {
        throw new Error(res.error || 'Failed to unfollow user');
      }
      return {
        userAddress: followedAddress,
        isFollowing: false,
        followersCount: -1, // Delta
        followingCount: 0,
      };
    } else {
      const res = await this.followUser(smartAccountClient, followedAddress);
      if (!res.success) {
        throw new Error(res.error || 'Failed to follow user');
      }
      return {
        userAddress: followedAddress,
        isFollowing: true,
        followersCount: 1, // Delta
        followingCount: 0,
      };
    }
  }
}

export const followRepository = new FollowRepository();
