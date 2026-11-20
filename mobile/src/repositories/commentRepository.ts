// mobile/src/repositories/commentRepository.ts
// Comment Repository Interface & Implementation

import { Comment } from '@/types/post';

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
}

export class CommentRepository implements ICommentRepository {
  async getComments(postId: string): Promise<Comment[]> {
    // Phase 8G will read from Firestore 'comments' collection
    return [];
  }

  subscribeToComments(postId: string, callback: (comments: Comment[]) => void): () => void {
    // Phase 8G will bind Firestore onSnapshot listener
    callback([]);
    return () => {};
  }

  async addComment(
    postId: string,
    author: string,
    text: string,
    username: string,
    sparksTip?: number
  ): Promise<Comment> {
    // Phase 8G will write to Firestore 'comments' collection
    return {
      id: `cmt_${Date.now()}`,
      postId,
      author,
      username,
      text,
      timestamp: Date.now(),
      sparksTip,
    };
  }
}

export const commentRepository = new CommentRepository();

