// mobile/src/repositories/followRepository.ts
// Follow Interaction Repository Interface & Implementation

import { FollowState } from '@/types/social';
import { theGraphService } from '@/services/theGraphService';

export interface IFollowRepository {
  isFollowing(follower: string, followed: string): Promise<boolean>;
  toggleFollow(
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState>;
}

export class FollowRepository implements IFollowRepository {
  async isFollowing(follower: string, followed: string): Promise<boolean> {
    return false;
  }

  async toggleFollow(
    followedAddress: string,
    currentFollowing: boolean,
    smartAccountClient?: any
  ): Promise<FollowState> {
    // Phase 8F will execute gasless SocialContract.followUser/unfollowUser via Pimlico
    return {
      userAddress: followedAddress,
      isFollowing: !currentFollowing,
      followersCount: currentFollowing ? -1 : 1, // Delta
      followingCount: 0,
    };
  }
}

export const followRepository = new FollowRepository();

