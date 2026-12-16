// mobile/src/repositories/likeRepository.ts
// Like Interaction Repository Interface & Implementation for Socio3 Mobile

import { LikeState } from '@/types/social';
import {
  likeService,
  LikePostParams,
  UnlikePostParams,
  LikeOperationResult,
} from '@/services/likeService';

export interface ILikeRepository {
  hasLiked(postId: string, userAddress: string): Promise<boolean>;
  getLikesCount(postId: string): Promise<number>;
  getUserLikedPostIds(userAddress: string): Promise<Set<string>>;
  toggleLike(
    postId: string,
    currentLiked: boolean,
    userAddress?: string,
    smartAccountClient?: any,
    postAuthor?: string,
    postData?: { caption?: string; imageUrl?: string }
  ): Promise<LikeState>;
  likePost(params: LikePostParams): Promise<LikeOperationResult>;
  unlikePost(params: UnlikePostParams): Promise<LikeOperationResult>;
}

export class LikeRepository implements ILikeRepository {
  async hasLiked(postId: string, userAddress: string): Promise<boolean> {
    return likeService.hasLiked(postId, userAddress);
  }

  async getLikesCount(postId: string): Promise<number> {
    return likeService.getLikesCount(postId);
  }

  async getUserLikedPostIds(userAddress: string): Promise<Set<string>> {
    return likeService.getUserLikedPostIds(userAddress);
  }

  async toggleLike(
    postId: string,
    currentLiked: boolean,
    userAddress = '',
    smartAccountClient?: any,
    postAuthor?: string,
    postData?: { caption?: string; imageUrl?: string }
  ): Promise<LikeState> {
    if (!userAddress && smartAccountClient?.account?.address) {
      userAddress = smartAccountClient.account.address;
    }

    if (currentLiked) {
      // User is currently liking it -> unlike
      const res = await this.unlikePost({ postId, userAddress, smartAccountClient });
      if (!res.success) {
        throw new Error(res.error || 'Failed to unlike post');
      }
      return {
        postId,
        hasLiked: false,
        likesCount: -1, // Delta
      };
    } else {
      // User is not liking it -> like
      const res = await this.likePost({
        postId,
        userAddress,
        smartAccountClient,
        postAuthor,
        postData,
      });
      if (!res.success) {
        throw new Error(res.error || 'Failed to like post');
      }
      return {
        postId,
        hasLiked: true,
        likesCount: 1, // Delta
      };
    }
  }

  async likePost(params: LikePostParams): Promise<LikeOperationResult> {
    return likeService.likePost(params);
  }

  async unlikePost(params: UnlikePostParams): Promise<LikeOperationResult> {
    return likeService.unlikePost(params);
  }
}

export const likeRepository = new LikeRepository();
