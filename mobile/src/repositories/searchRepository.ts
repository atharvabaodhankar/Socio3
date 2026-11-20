// mobile/src/repositories/searchRepository.ts
// Search Repository Interface & Implementation

import { Post } from '@/types/post';
import { UserProfile } from '@/types/user';
import { theGraphService } from '@/services/theGraphService';

export interface ISearchRepository {
  search(query: string): Promise<{ users: UserProfile[]; posts: Post[] }>;
}

export class SearchRepository implements ISearchRepository {
  async search(query: string): Promise<{ users: UserProfile[]; posts: Post[] }> {
    return theGraphService.search(query);
  }
}

export const searchRepository = new SearchRepository();

