// mobile/src/repositories/searchRepository.ts
// Search Repository Interface & Implementation

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';

export interface ISearchRepository {
  search(query: string): Promise<{ users: UserProfile[]; posts: Post[] }>;
  searchUsers(query: string, limit?: number): Promise<UserProfile[]>;
  searchPosts(query: string, limit?: number): Promise<Post[]>;
}

export class SearchRepository implements ISearchRepository {
  async search(query: string): Promise<{ users: UserProfile[]; posts: Post[] }> {
    return theGraphService.search(query);
  }

  async searchUsers(query: string, limit: number = 20): Promise<UserProfile[]> {
    return theGraphService.searchUsers(query, limit);
  }

  async searchPosts(query: string, limit: number = 20): Promise<Post[]> {
    return theGraphService.searchPosts(query, limit);
  }
}

export const searchRepository = new SearchRepository();
