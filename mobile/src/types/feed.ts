// mobile/src/types/feed.ts
// Feed & discovery response models

import { Post } from './post';
import { UserProfile } from './user';

export type FeedMode = 'for-you' | 'following' | 'trending' | 'recent';

export interface FeedResponse {
  posts: Post[];
  creators: UserProfile[];
  hasMore: boolean;
  cursor?: string;
  mode?: FeedMode;
}

export type ExploreCategory = 'trending' | 'recent' | 'tipped';

