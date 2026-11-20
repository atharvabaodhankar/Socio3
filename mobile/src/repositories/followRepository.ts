// mobile/src/repositories/followRepository.ts
// Follow Interaction Repository Interface & Implementation for Socio3 Mobile

import { FollowState } from '@/types/social';
import { profileService } from '@/services/profileService';

export interface IFollowRepository {
  isFollowing(follower: string, followed: string): Promise<boolean>;
  toggleFollow(
    followerAddress: string,
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState>;
}

export class FollowRepository implements IFollowRepository {
  async isFollowing(follower: string, followed: string): Promise<boolean> {
    return profileService.isFollowing(follower, followed);
  }

  async toggleFollow(
    followerAddress: string,
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState> {
    if (smartAccountClient) {
      if (currentFollowing) {
        await profileService.unfollowUser(smartAccountClient, followedAddress);
      } else {
        await profileService.followUser(smartAccountClient, followedAddress);
      }
    }

    return {
      userAddress: followedAddress,
      isFollowing: !currentFollowing,
      followersCount: currentFollowing ? -1 : 1,
      followingCount: 0,
    };
  }
}

export const followRepository = new FollowRepository();
