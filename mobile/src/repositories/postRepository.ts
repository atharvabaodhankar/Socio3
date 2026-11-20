// mobile/src/repositories/postRepository.ts
// Post Repository Interface & Implementation

import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { ipfsService, UploadResult } from '@/services/ipfsService';
import { apiClient } from '@/services/api/apiClient';

export interface IPostRepository {
  getPostById(postId: string): Promise<Post | null>;
  uploadMedia(imageUri: string): Promise<UploadResult>;
  createPost(caption: string, ipfsHash: string, smartAccountClient?: any): Promise<{ success: boolean; txHash?: string }>;
}

export class PostRepository implements IPostRepository {
  async getPostById(postId: string): Promise<Post | null> {
    return theGraphService.getPostById(postId);
  }

  async uploadMedia(imageUri: string): Promise<UploadResult> {
    return ipfsService.uploadMedia(imageUri);
  }

  async createPost(
    caption: string,
    ipfsHash: string,
    smartAccountClient?: any
  ): Promise<{ success: boolean; txHash?: string }> {
    // Phase 8D will execute gasless PostContract.createPost via Pimlico Smart Account
    return { success: true };
  }
}

export const postRepository = new PostRepository();

