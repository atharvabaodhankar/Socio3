// mobile/src/repositories/feedRepository.ts
// Feed Repository Interface & Implementation

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { FeedResponse } from '@/types/feed';
import { theGraphService } from '@/services/theGraphService';
import { apiClient } from '@/services/api/apiClient';

export interface IFeedRepository {
  getFeedPosts(page?: number, pageSize?: number): Promise<Post[]>;
  getCreators(limit?: number): Promise<UserProfile[]>;
  getRankedFeed(): Promise<Post[]>;
  logInteraction(postId: string, type: 'view' | 'click' | 'share'): Promise<void>;
}

export class FeedRepository implements IFeedRepository {
  /**
   * Fetch feed posts (primary source: The Graph on-chain indexed events)
   */
  async getFeedPosts(page: number = 0, pageSize: number = 20): Promise<Post[]> {
    return theGraphService.getFeedPosts(page, pageSize);
  }

  /**
   * Fetch distinct active creators for stories row
   */
  async getCreators(limit: number = 25): Promise<UserProfile[]> {
    return theGraphService.getCreators(limit);
  }

  /**
   * Optional server-ranked feed from backend Redis cache
   */
  async getRankedFeed(): Promise<Post[]> {
    try {
      const res = await apiClient.get<{ posts: Post[] }>('/api/feed/ranked');
      if (res.ok && res.data?.posts && res.data.posts.length > 0) {
        return res.data.posts;
      }
    } catch {
      // Fallback to on-chain subgraph
    }
    return this.getFeedPosts();
  }

  /**
   * Log feed interaction for ranking algorithms
   */
  async logInteraction(postId: string, type: 'view' | 'click' | 'share'): Promise<void> {
    try {
      await apiClient.post('/api/feed/interaction', { postId, type });
    } catch {
      // Non-blocking interaction telemetry
    }
  }
}

export const feedRepository = new FeedRepository();

