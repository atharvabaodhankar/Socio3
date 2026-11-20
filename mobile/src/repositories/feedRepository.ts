// mobile/src/repositories/feedRepository.ts
// Feed Repository Interface & Implementation for Socio3 Mobile

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { FeedMode } from '@/types/feed';
import { feedService } from '@/services/feedService';

export interface IFeedRepository {
  getFeedPosts(mode: FeedMode, userAddress?: string, page?: number, pageSize?: number): Promise<Post[]>;
  getFollowingFeed(userAddress: string, page?: number, pageSize?: number): Promise<{ posts: Post[]; hasFollowing: boolean }>;
  getTrendingFeed(page?: number, pageSize?: number): Promise<Post[]>;
  getRecentFeed(page?: number, pageSize?: number): Promise<Post[]>;
  getCreators(limit?: number): Promise<UserProfile[]>;
  logInteraction(userAddress: string, postId: string, type: 'view' | 'like' | 'comment' | 'tip'): Promise<void>;
}

export class FeedRepository implements IFeedRepository {
  /**
   * Fetch feed posts for a given mode ('for-you', 'following', 'trending', 'recent')
   */
  async getFeedPosts(
    mode: FeedMode = 'for-you',
    userAddress?: string,
    page: number = 0,
    pageSize: number = 20
  ): Promise<Post[]> {
    switch (mode) {
      case 'for-you':
        return feedService.getRankedFeed(userAddress, page, pageSize);
      case 'following':
        if (!userAddress) {
          return feedService.getRecentFeed(page, pageSize);
        }
        const { posts } = await feedService.getFollowingFeed(userAddress, page, pageSize);
        return posts;
      case 'trending':
        return feedService.getTrendingFeed(page, pageSize);
      case 'recent':
      default:
        return feedService.getRecentFeed(page, pageSize);
    }
  }

  async getFollowingFeed(
    userAddress: string,
    page: number = 0,
    pageSize: number = 20
  ): Promise<{ posts: Post[]; hasFollowing: boolean }> {
    return feedService.getFollowingFeed(userAddress, page, pageSize);
  }

  async getTrendingFeed(page: number = 0, pageSize: number = 20): Promise<Post[]> {
    return feedService.getTrendingFeed(page, pageSize);
  }

  async getRecentFeed(page: number = 0, pageSize: number = 20): Promise<Post[]> {
    return feedService.getRecentFeed(page, pageSize);
  }

  async getCreators(limit: number = 25): Promise<UserProfile[]> {
    return feedService.getCreators(limit);
  }

  async logInteraction(
    userAddress: string,
    postId: string,
    type: 'view' | 'like' | 'comment' | 'tip'
  ): Promise<void> {
    return feedService.logInteraction(userAddress, postId, type);
  }
}

export const feedRepository = new FeedRepository();
