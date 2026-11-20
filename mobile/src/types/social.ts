// mobile/src/types/social.ts
// Social interaction state models (Likes, Follows)

export interface LikeState {
  postId: string;
  hasLiked: boolean;
  likesCount: number;
  isPending?: boolean;
}

export interface FollowState {
  userAddress: string;
  isFollowing: boolean;
  followersCount: number;
  followingCount: number;
  isPending?: boolean;
}

