// mobile/src/services/firestoreService.ts
// Direct Firestore REST API Client for Socio3 Mobile
// Provides real-time read/write interoperability with the web app without native SDK bloat.

const FIRESTORE_BASE_URL = 'https://firestore.googleapis.com/v1/projects/socio3-3c5a3/databases/(default)/documents';

export interface FirestoreLikedPostData {
  caption?: string;
  imageUrl?: string;
}

export const firestoreService = {
  /**
   * Save a like record to Firestore in the 'likedPosts' collection.
   * Matches the exact schema used by frontend/src/services/likedPostsService.js.
   */
  async addLikedPost(
    userAddress: string,
    postId: string,
    postAuthor = '',
    postData: FirestoreLikedPostData = {}
  ): Promise<string | null> {
    if (!userAddress || !postId) return null;

    try {
      const payload = {
        fields: {
          userAddress: { stringValue: userAddress.toLowerCase() },
          postId: { stringValue: String(postId) },
          postAuthor: { stringValue: (postAuthor || '').toLowerCase() },
          postCaption: { stringValue: postData.caption || '' },
          postImageUrl: { stringValue: postData.imageUrl || '' },
          likedAt: { timestampValue: new Date().toISOString() },
        },
      };

      const res = await fetch(`${FIRESTORE_BASE_URL}/likedPosts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.warn('[FirestoreService] addLikedPost HTTP error:', res.status);
        return null;
      }

      const data = await res.json();
      return data.name ? data.name.split('/').pop() : null;
    } catch (err: any) {
      console.warn('[FirestoreService] addLikedPost failed:', err?.message || err);
      return null;
    }
  },

  /**
   * Remove a like record from Firestore for a given user and post.
   */
  async deleteLikedPost(userAddress: string, postId: string): Promise<boolean> {
    if (!userAddress || !postId) return false;

    try {
      // 1. Query for the matching document
      const queryBody = {
        structuredQuery: {
          from: [{ collectionId: 'likedPosts' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'userAddress' },
                    op: 'EQUAL',
                    value: { stringValue: userAddress.toLowerCase() },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'postId' },
                    op: 'EQUAL',
                    value: { stringValue: String(postId) },
                  },
                },
              ],
            },
          },
          limit: 10,
        },
      };

      const searchRes = await fetch(`${FIRESTORE_BASE_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryBody),
      });

      if (!searchRes.ok) return false;

      const results = await searchRes.json();
      if (!Array.isArray(results)) return false;

      // 2. Delete each matching document
      const deletePromises = results
        .filter((item) => item.document && item.document.name)
        .map((item) =>
          fetch(`https://firestore.googleapis.com/v1/${item.document.name}`, {
            method: 'DELETE',
          })
        );

      await Promise.all(deletePromises);
      return true;
    } catch (err: any) {
      console.warn('[FirestoreService] deleteLikedPost failed:', err?.message || err);
      return false;
    }
  },

  /**
   * Check if a specific post has been liked by the user in Firestore.
   */
  async isPostLiked(userAddress: string, postId: string): Promise<boolean> {
    if (!userAddress || !postId) return false;

    try {
      const queryBody = {
        structuredQuery: {
          from: [{ collectionId: 'likedPosts' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'userAddress' },
                    op: 'EQUAL',
                    value: { stringValue: userAddress.toLowerCase() },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'postId' },
                    op: 'EQUAL',
                    value: { stringValue: String(postId) },
                  },
                },
              ],
            },
          },
          limit: 1,
        },
      };

      const res = await fetch(`${FIRESTORE_BASE_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryBody),
      });

      if (!res.ok) return false;

      const results = await res.json();
      return Array.isArray(results) && results.some((item) => Boolean(item.document));
    } catch (err: any) {
      console.warn('[FirestoreService] isPostLiked check failed:', err?.message || err);
      return false;
    }
  },

  /**
   * Fetch all post IDs liked by a given user address from Firestore.
   */
  async getUserLikedPostIds(userAddress: string, limitCount = 100): Promise<Set<string>> {
    const likedSet = new Set<string>();
    if (!userAddress) return likedSet;

    try {
      const queryBody = {
        structuredQuery: {
          from: [{ collectionId: 'likedPosts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'userAddress' },
              op: 'EQUAL',
              value: { stringValue: userAddress.toLowerCase() },
            },
          },
          limit: limitCount,
        },
      };

      const res = await fetch(`${FIRESTORE_BASE_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryBody),
      });

      if (!res.ok) return likedSet;

      const results = await res.json();
      if (Array.isArray(results)) {
        for (const item of results) {
          const doc = item.document;
          const pid = doc?.fields?.postId?.stringValue;
          if (pid) {
            likedSet.add(String(pid));
          }
        }
      }
    } catch (err: any) {
      console.warn('[FirestoreService] getUserLikedPostIds failed:', err?.message || err);
    }

    return likedSet;
  },

  /**
   * Get like count for a specific post from Firestore.
   */
  async getPostLikeCount(postId: string): Promise<number> {
    if (!postId) return 0;

    try {
      const queryBody = {
        structuredQuery: {
          from: [{ collectionId: 'likedPosts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'postId' },
              op: 'EQUAL',
              value: { stringValue: String(postId) },
            },
          },
        },
      };

      const res = await fetch(`${FIRESTORE_BASE_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryBody),
      });

      if (!res.ok) return 0;

      const results = await res.json();
      if (Array.isArray(results)) {
        return results.filter((item) => Boolean(item.document)).length;
      }
      return 0;
    } catch (err: any) {
      console.warn('[FirestoreService] getPostLikeCount failed:', err?.message || err);
      return 0;
    }
  },
};

