// mobile/src/types/feed.ts
// Feed & discovery response models

import { Post } from './post';
import { UserProfile } from './user';

export interface FeedResponse {
  posts: Post[];
  creators: UserProfile[];
  hasMore: boolean;
  cursor?: string;
}

export type ExploreCategory = 'trending' | 'recent' | 'tipped';

