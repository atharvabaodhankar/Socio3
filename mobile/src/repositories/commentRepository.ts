// mobile/src/repositories/commentRepository.ts
// Comment Repository Interface & Implementation for Socio3 Mobile

import { Comment } from '@/types/post';
import { commentService } from '@/services/commentService';

export interface ICommentRepository {
  getComments(postId: string): Promise<Comment[]>;
  subscribeToComments(postId: string, callback: (comments: Comment[]) => void): () => void;
  addComment(
    postId: string,
    author: string,
    text: string,
    username: string,
    sparksTip?: number
  ): Promise<Comment>;
  getCommentCount(postId: string): Promise<number>;
}

export class CommentRepository implements ICommentRepository {
  async getComments(postId: string): Promise<Comment[]> {
    return commentService.getComments(postId);
  }

  subscribeToComments(postId: string, callback: (comments: Comment[]) => void): () => void {
    return commentService.subscribeToComments(postId, callback);
  }

  async addComment(
    postId: string,
    author: string,
    text: string,
    username: string,
    sparksTip?: number
  ): Promise<Comment> {
    return commentService.addComment({
      postId,
      userAddress: author,
      text,
      username,
      sparksTip,
    });
  }

  async getCommentCount(postId: string): Promise<number> {
    return commentService.getCommentCount(postId);
  }
}

export const commentRepository = new CommentRepository();
