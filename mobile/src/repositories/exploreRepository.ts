// mobile/src/repositories/exploreRepository.ts
// Explore Repository Interface & Implementation

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';
import { feedService } from '@/services/feedService';

export interface IExploreRepository {
  getExplorePosts(filter: 'recent' | 'trending' | 'tipped'): Promise<Post[]>;
  getTopCreators(limit?: number): Promise<UserProfile[]>;
}

export class ExploreRepository implements IExploreRepository {
  async getExplorePosts(
    filter: 'recent' | 'trending' | 'tipped' = 'trending'
  ): Promise<Post[]> {
    if (filter === 'trending') {
      try {
        const trendingFeed = await feedService.getTrendingFeed(0, 30);
        if (trendingFeed && trendingFeed.length > 0) {
          return trendingFeed;
        }
      } catch (err) {
        console.warn(
          '[ExploreRepository] Backend trending feed fallback to The Graph:',
          err
        );
      }
    }
    return theGraphService.getExplorePosts(filter);
  }

  async getTopCreators(limit: number = 25): Promise<UserProfile[]> {
    return theGraphService.getCreators(limit);
  }
}

export const exploreRepository = new ExploreRepository();
