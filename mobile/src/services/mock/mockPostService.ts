/**
 * ============================================================================
 * TEMPORARY MOCK POST SERVICE (PHASE 3)
 * ============================================================================
 * Screen → Hook → Service/Repository → Mock Data architecture.
 * This service simulates network latency and state changes in memory.
 * ============================================================================
 */

import { Post } from '@/types/post';
import { MOCK_POSTS, MOCK_COMMENTS, MockComment } from './mockData';

class MockPostService {
  private posts: Post[] = [...MOCK_POSTS];
  private comments: Record<string, MockComment[]> = { ...MOCK_COMMENTS };

  async getFeedPosts(): Promise<Post[]> {
    await this.delay(300);
    return [...this.posts];
  }

  async getExplorePosts(filter: 'trending' | 'tipped' | 'recent' = 'trending'): Promise<Post[]> {
    await this.delay(300);
    const sorted = [...this.posts];
    if (filter === 'trending') {
      return sorted.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
    }
    if (filter === 'recent') {
      return sorted.sort((a, b) => b.timestamp - a.timestamp);
    }
    return sorted;
  }

  async getPostById(id: string): Promise<Post | null> {
    await this.delay(200);
    return this.posts.find((p) => p.id === id) || null;
  }

  async getComments(postId: string): Promise<MockComment[]> {
    await this.delay(200);
    return this.comments[postId] ? [...this.comments[postId]] : [];
  }

  async addComment(postId: string, text: string, sparksTip?: number): Promise<MockComment> {
    await this.delay(350);
    const newComment: MockComment = {
      id: `c_${Date.now()}`,
      postId,
      author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
      username: 'atharva',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&q=80',
      text,
      timestamp: Date.now(),
      sparksTip,
    };

    if (!this.comments[postId]) {
      this.comments[postId] = [];
    }
    // Super comments (with tips) are prepended to top
    if (sparksTip && sparksTip > 0) {
      this.comments[postId].unshift(newComment);
    } else {
      this.comments[postId].push(newComment);
    }

    // Increment count on post
    const post = this.posts.find((p) => p.id === postId);
    if (post) {
      post.commentsCount = (post.commentsCount || 0) + 1;
    }

    return newComment;
  }

  async toggleLike(postId: string): Promise<{ hasLiked: boolean; likesCount: number }> {
    await this.delay(150);
    const post = this.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found');

    post.hasLiked = !post.hasLiked;
    post.likesCount = (post.likesCount || 0) + (post.hasLiked ? 1 : -1);

    return {
      hasLiked: post.hasLiked,
      likesCount: post.likesCount,
    };
  }

  async tipPost(postId: string, amount: number): Promise<{ success: boolean; newTotal: number }> {
    await this.delay(400);
    return {
      success: true,
      newTotal: amount,
    };
  }

  async createPost(caption: string, imageUrl?: string): Promise<Post> {
    await this.delay(600);
    const newPost: Post = {
      id: String(Date.now()),
      author: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
      caption,
      imageUrl: imageUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&q=80',
      ipfsHash: `Qm${Math.random().toString(36).substring(2, 15)}`,
      timestamp: Date.now(),
      likesCount: 0,
      commentsCount: 0,
      hasLiked: false,
    };

    this.posts.unshift(newPost);
    return newPost;
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const mockPostService = new MockPostService();

