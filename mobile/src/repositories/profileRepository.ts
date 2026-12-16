// mobile/src/repositories/profileRepository.ts
// Profile Repository Interface & Implementation for Socio3 Mobile

import { UserProfile } from '@/types/user';
import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { ipfsService, UploadResult } from '@/services/ipfsService';
import { profileService, SaveProfileParams, SaveProfileResult } from '@/services/profileService';

export interface IProfileRepository {
  getProfile(addressOrUsername: string): Promise<UserProfile | null>;
  getPostsByAuthor(authorAddress: string): Promise<Post[]>;
  isUsernameAvailable(username: string): Promise<boolean>;
  hasProfile(userAddress: string): Promise<boolean>;
  saveProfile(smartAccountClient: any, params: SaveProfileParams, isNew?: boolean): Promise<SaveProfileResult>;
  uploadAvatar(uri: string): Promise<UploadResult>;
}

export class ProfileRepository implements IProfileRepository {
  async getProfile(addressOrUsername: string): Promise<UserProfile | null> {
    return profileService.getUserProfile(addressOrUsername);
  }

  async getPostsByAuthor(authorAddress: string): Promise<Post[]> {
    return theGraphService.getPostsByAuthor(authorAddress);
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    return profileService.isUsernameAvailable(username);
  }

  async hasProfile(userAddress: string): Promise<boolean> {
    return profileService.hasProfile(userAddress);
  }

  async saveProfile(
    smartAccountClient: any,
    params: SaveProfileParams,
    isNew?: boolean
  ): Promise<SaveProfileResult> {
    return profileService.saveUserProfile(smartAccountClient, params, isNew);
  }

  async uploadAvatar(uri: string): Promise<UploadResult> {
    return ipfsService.uploadMedia(uri, 'avatar.jpg');
  }
}

export const profileRepository = new ProfileRepository();
