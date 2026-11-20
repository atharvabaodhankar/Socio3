// mobile/src/repositories/exploreRepository.ts
// Explore Repository Interface & Implementation

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';

export interface IExploreRepository {
  getExplorePosts(filter: 'recent' | 'trending' | 'tipped'): Promise<Post[]>;
  getTopCreators(limit?: number): Promise<UserProfile[]>;
}

export class ExploreRepository implements IExploreRepository {
  async getExplorePosts(filter: 'recent' | 'trending' | 'tipped' = 'trending'): Promise<Post[]> {
    return theGraphService.getExplorePosts(filter);
  }

  async getTopCreators(limit: number = 25): Promise<UserProfile[]> {
    return theGraphService.getCreators(limit);
  }
}

export const exploreRepository = new ExploreRepository();

