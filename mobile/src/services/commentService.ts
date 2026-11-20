// mobile/src/services/commentService.ts
// Real Firebase/Firestore Comments Service for Socio3 Mobile
// Supports adding comments, reading history, and real-time live listeners.

import {
  collection,
  doc,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  setDoc,
  increment,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { Comment } from '@/types/post';
import { apiClient } from './apiClient';
import { formatAddress } from '@/utils/formatting';

const COMMENTS_COLLECTION = 'comments';
const POST_STATS_COLLECTION = 'postStats';

export interface AddCommentParams {
  postId: string;
  userAddress: string;
  text: string;
  username?: string;
  avatarUrl?: string;
  sparksTip?: number;
}

/**
 * Normalizes Firestore document into standard Socio3 Comment model
 */
function mapDocToComment(docId: string, data: any, postId: string): Comment {
  let timestampMs = Date.now();
  if (data.timestamp instanceof Timestamp) {
    timestampMs = data.timestamp.toMillis();
  } else if (data.timestamp?.seconds) {
    timestampMs = data.timestamp.seconds * 1000;
  } else if (typeof data.timestamp === 'number') {
    timestampMs = data.timestamp;
  } else if (data.createdAt) {
    timestampMs = new Date(data.createdAt).getTime();
  }

  const author = (data.userAddress || data.author || '').toLowerCase();
  const username = data.username || (author ? formatAddress(author) : 'Anonymous');

  return {
    id: docId,
    postId: String(postId),
    author,
    username,
    avatarUrl: data.avatarUrl || null,
    text: data.comment || data.text || '',
    timestamp: timestampMs,
    sparksTip: Number(data.sparksTip || 0),
  };
}

export const commentService = {
  /**
   * Add a new comment to Firestore.
   * Matches the exact schema from frontend/src/services/firebaseService.js.
   */
  async addComment({
    postId,
    userAddress,
    text,
    username,
    avatarUrl,
    sparksTip = 0,
  }: AddCommentParams): Promise<Comment> {
    const postIdStr = String(postId);
    const cleanAddress = userAddress.toLowerCase();

    try {
      const payload: Record<string, any> = {
        postId: postIdStr,
        userAddress: cleanAddress,
        comment: text,
        timestamp: serverTimestamp(),
        username: username || '',
        avatarUrl: avatarUrl || '',
        sparksTip: Number(sparksTip || 0),
      };

      const docRef = await addDoc(collection(db, COMMENTS_COLLECTION), payload);

      // Update postStats collection comment count
      try {
        const statsRef = doc(db, POST_STATS_COLLECTION, postIdStr);
        await setDoc(
          statsRef,
          {
            commentCount: increment(1),
          },
          { merge: true }
        );
      } catch (statsErr) {
        console.warn('[CommentService] postStats update notice:', statsErr);
      }

      // Log interaction telemetry to backend
      apiClient
        .post('/api/feed/interaction', {
          userAddress: cleanAddress,
          postId: postIdStr,
          interactionType: 'comment',
        })
        .catch((telemetryErr) =>
          console.warn('[CommentService] Interaction telemetry notice:', telemetryErr)
        );

      return {
        id: docRef.id,
        postId: postIdStr,
        author: cleanAddress,
        username: username || formatAddress(cleanAddress),
        avatarUrl,
        text,
        timestamp: Date.now(),
        sparksTip,
      };
    } catch (err: any) {
      console.error('[CommentService] addComment failed:', err);
      throw new Error(err?.message || 'Failed to post comment to Firestore');
    }
  },

  /**
   * Fetch all comments for a post ordered from newest to oldest.
   */
  async getComments(postId: string): Promise<Comment[]> {
    if (!postId) return [];
    const postIdStr = String(postId);

    try {
      const commentsQuery = query(
        collection(db, COMMENTS_COLLECTION),
        where('postId', '==', postIdStr),
        orderBy('timestamp', 'desc')
      );

      const querySnapshot = await getDocs(commentsQuery);
      const comments: Comment[] = [];

      querySnapshot.forEach((d) => {
        comments.push(mapDocToComment(d.id, d.data(), postIdStr));
      });

      return comments;
    } catch (err: any) {
      console.warn('[CommentService] getComments error, falling back without orderBy:', err);
      // Fallback query if composite index is still propagating
      try {
        const fallbackQuery = query(
          collection(db, COMMENTS_COLLECTION),
          where('postId', '==', postIdStr)
        );
        const snapshot = await getDocs(fallbackQuery);
        const list: Comment[] = [];
        snapshot.forEach((d) => {
          list.push(mapDocToComment(d.id, d.data(), postIdStr));
        });
        return list.sort((a, b) => b.timestamp - a.timestamp);
      } catch (fallbackErr) {
        console.error('[CommentService] getComments fallback error:', fallbackErr);
        return [];
      }
    }
  },

  /**
   * Subscribe to real-time comments updates for a post.
   * Cleans up listener automatically when unsubscribed.
   */
  subscribeToComments(
    postId: string,
    callback: (comments: Comment[]) => void
  ): () => void {
    if (!postId) {
      callback([]);
      return () => {};
    }

    const postIdStr = String(postId);

    try {
      const commentsQuery = query(
        collection(db, COMMENTS_COLLECTION),
        where('postId', '==', postIdStr),
        orderBy('timestamp', 'desc')
      );

      return onSnapshot(
        commentsQuery,
        (snapshot) => {
          const comments: Comment[] = [];
          snapshot.forEach((d) => {
            comments.push(mapDocToComment(d.id, d.data(), postIdStr));
          });
          callback(comments);
        },
        (error) => {
          console.warn('[CommentService] onSnapshot ordered listener notice:', error.message);
          // Fallback listener without orderBy in case index is pending
          const fallbackQuery = query(
            collection(db, COMMENTS_COLLECTION),
            where('postId', '==', postIdStr)
          );
          return onSnapshot(fallbackQuery, (snap) => {
            const list: Comment[] = [];
            snap.forEach((d) => {
              list.push(mapDocToComment(d.id, d.data(), postIdStr));
            });
            callback(list.sort((a, b) => b.timestamp - a.timestamp));
          });
        }
      );
    } catch (err) {
      console.warn('[CommentService] subscribeToComments exception:', err);
      return () => {};
    }
  },

  /**
   * Get total comment count for a post.
   */
  async getCommentCount(postId: string): Promise<number> {
    if (!postId) return 0;
    try {
      const list = await this.getComments(postId);
      return list.length;
    } catch {
      return 0;
    }
  },
};

