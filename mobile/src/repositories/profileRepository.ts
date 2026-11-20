// mobile/src/repositories/profileRepository.ts
// Profile Repository Interface & Implementation

import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { apiClient } from '@/services/api/apiClient';

export interface IProfileRepository {
  getProfile(addressOrUsername: string): Promise<UserProfile | null>;
  getPostsByAuthor(authorAddress: string): Promise<Post[]>;
  isUsernameAvailable(username: string): Promise<boolean>;
  updateProfile(updates: Partial<UserProfile>, smartAccountClient?: any): Promise<boolean>;
}

export class ProfileRepository implements IProfileRepository {
  async getProfile(addressOrUsername: string): Promise<UserProfile | null> {
    return theGraphService.getUserProfile(addressOrUsername);
  }

  async getPostsByAuthor(authorAddress: string): Promise<Post[]> {
    return theGraphService.getPostsByAuthor(authorAddress);
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    // Phase 8C will hook to ProfileContract.isUsernameAvailable on Polygon Amoy
    return true;
  }

  async updateProfile(updates: Partial<UserProfile>, smartAccountClient?: any): Promise<boolean> {
    // Phase 8C will execute gasless ProfileContract.updateProfile via Pimlico Smart Account
    return true;
  }
}

export const profileRepository = new ProfileRepository();

