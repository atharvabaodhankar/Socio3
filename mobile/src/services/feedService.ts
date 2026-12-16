// mobile/src/services/feedService.ts
// Real Feed Service for Socio3 Mobile (Polygon Amoy & Staging Backend)

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { FeedMode } from '@/types/feed';
import { apiClient } from './apiClient';
import { theGraphService, mapGraphPostToMobilePost } from './theGraphService';

export const feedService = {
  /**
   * Fetch Instagram-style personalized AI ranked feed from backend Redis cache.
   * If backend is unavailable or user has no address, smoothly falls back to on-chain Graph feed.
   */
  async getRankedFeed(userAddress?: string, page = 0, pageSize = 20): Promise<Post[]> {
    if (!userAddress) {
      return theGraphService.getFeedPosts(page, pageSize);
    }

    const cleanAddr = userAddress.toLowerCase().trim();
    try {
      const res = await apiClient.get<any[]>(
        `/api/feed/ranked?userAddress=${encodeURIComponent(cleanAddr)}`,
        { timeoutMs: 8000 }
      );

      if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
        // Backend returns scored pool of up to 150 posts. Paginate locally.
        const start = page * pageSize;
        const pageSlice = res.data.slice(start, start + pageSize);
        if (pageSlice.length > 0) {
          return await Promise.all(pageSlice.map(mapGraphPostToMobilePost));
        }
        return [];
      }
    } catch (err) {
      console.warn('[FeedService] Ranked feed fetch failed, falling back to subgraph:', err);
    }

    return theGraphService.getFeedPosts(page, pageSize);
  },

  /**
   * Fetch Trending Feed based on algorithmic engagement & recency decay (GET /api/feed/trending)
   */
  async getTrendingFeed(page = 0, pageSize = 20): Promise<Post[]> {
    try {
      const res = await apiClient.get<any[]>('/api/feed/trending', { timeoutMs: 8000 });
      if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
        const start = page * pageSize;
        const pageSlice = res.data.slice(start, start + pageSize);
        if (pageSlice.length > 0) {
          return await Promise.all(pageSlice.map(mapGraphPostToMobilePost));
        }
        return [];
      }
    } catch (err) {
      console.warn('[FeedService] Trending feed fetch failed, falling back to explore:', err);
    }

    return theGraphService.getExplorePosts('trending');
  },

  /**
   * Fetch Following Feed — posts from creators the user follows on Polygon Amoy
   */
  async getFollowingFeed(
    userAddress: string,
    page = 0,
    pageSize = 20
  ): Promise<{ posts: Post[]; hasFollowing: boolean }> {
    return theGraphService.getFollowingFeed(userAddress, page, pageSize);
  },

  /**
   * Fetch chronological on-chain feed directly from The Graph
   */
  async getRecentFeed(page = 0, pageSize = 20): Promise<Post[]> {
    return theGraphService.getFeedPosts(page, pageSize);
  },

  /**
   * Fetch creators for stories bar (ordered by follower count)
   */
  async getCreators(limit = 25): Promise<UserProfile[]> {
    return theGraphService.getCreators(limit);
  },

  /**
   * Log user feed interaction to build interest profile (POST /api/feed/interaction)
   */
  async logInteraction(
    userAddress: string,
    postId: string,
    interactionType: 'view' | 'like' | 'comment' | 'tip'
  ): Promise<void> {
    if (!userAddress || !postId) return;
    try {
      await apiClient.post('/api/feed/interaction', {
        userAddress: userAddress.toLowerCase().trim(),
        postId,
        interactionType,
      });
    } catch {
      // Non-blocking interaction telemetry
    }
  },
};

