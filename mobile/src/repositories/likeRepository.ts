// mobile/src/repositories/likeRepository.ts
// Like Interaction Repository Interface & Implementation

import { LikeState } from '@/types/social';
import { apiClient } from '@/services/api/apiClient';

export interface ILikeRepository {
  hasLiked(postId: string, userAddress: string): Promise<boolean>;
  toggleLike(postId: string, currentLiked: boolean, smartAccountClient?: any): Promise<LikeState>;
}

export class LikeRepository implements ILikeRepository {
  async hasLiked(postId: string, userAddress: string): Promise<boolean> {
    // Reads like status from social contract / sub-graph
    return false;
  }

  async toggleLike(
    postId: string,
    currentLiked: boolean,
    smartAccountClient?: any
  ): Promise<LikeState> {
    // Phase 8E will dispatch gasless SocialContract.likePost/unlikePost via Pimlico
    return {
      postId,
      hasLiked: !currentLiked,
      likesCount: currentLiked ? -1 : 1, // Delta
    };
  }
}

export const likeRepository = new LikeRepository();

