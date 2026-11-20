/**
 * Post & Content Data Models
 */

export interface Post {
  id: string;
  author: string;
  authorUsername?: string | null;
  authorProfileHash?: string | null;
  authorAvatarUrl?: string | null;
  ipfsHash: string;
  caption?: string;
  imageUrl?: string;
  timestamp: number;
  likesCount?: number;
  commentsCount?: number;
  tipsTotal?: number;
  hasLiked?: boolean;
  trendingScore?: number;
  feedScore?: number;
}

export interface Comment {
  id: string;
  postId: string;
  author: string;
  username: string;
  avatarUrl?: string;
  text: string;
  timestamp: number;
  sparksTip?: number;
}

export interface PostMetadata {
  description: string;
  image?: string;
  topics?: string[];
  hashtags?: string[];
  altText?: string;
}

