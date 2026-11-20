/**
 * User & Profile Data Models
 */

export interface UserProfile {
  address: string;
  smartAccountAddress?: string;
  username: string;
  displayName?: string;
  bio?: string;
  avatarIpfsHash?: string;
  avatarUrl?: string;
  followersCount: number;
  followingCount: number;
  totalTipsReceived?: number;
}

export interface AuthUser {
  id: string;
  address: string;
  smartAccountAddress?: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl: string;
}
