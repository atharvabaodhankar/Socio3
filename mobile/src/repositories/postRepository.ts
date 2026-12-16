// mobile/src/repositories/postRepository.ts
// Post Repository Interface & Implementation for Socio3 Mobile

import { Post } from '@/types/post';
import { theGraphService } from '@/services/theGraphService';
import { ipfsService, UploadResult } from '@/services/ipfsService';
import { postService, CreatePostParams, CreatePostResult } from '@/services/postService';

export interface IPostRepository {
  getPostById(postId: string): Promise<Post | null>;
  uploadMedia(imageUri: string, filename?: string): Promise<UploadResult>;
  uploadMetadata(imageHash: string, caption?: string): Promise<UploadResult>;
  createPost(params: CreatePostParams): Promise<CreatePostResult>;
  getPostCount(): Promise<number>;
}

export class PostRepository implements IPostRepository {
  async getPostById(postId: string): Promise<Post | null> {
    return theGraphService.getPostById(postId);
  }

  async uploadMedia(imageUri: string, filename = 'post.jpg'): Promise<UploadResult> {
    return ipfsService.uploadMedia(imageUri, filename);
  }

  async uploadMetadata(imageHash: string, caption = ''): Promise<UploadResult> {
    return ipfsService.uploadMetadata(imageHash, caption);
  }

  async createPost(params: CreatePostParams): Promise<CreatePostResult> {
    return postService.createPost(params);
  }

  async getPostCount(): Promise<number> {
    return postService.getPostCount();
  }
}

export const postRepository = new PostRepository();
