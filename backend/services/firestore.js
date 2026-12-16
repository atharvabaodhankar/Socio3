// backend/services/firestore.js
// Firestore integration using Firebase Admin SDK

import { db } from './firebaseAdmin.js';
import { cacheSet } from './redis.js';

/**
 * Fetch all post statistics (comment counts, share counts) from Firestore.
 * Returns a Map of postId -> stats object.
 */
export const getAllPostStats = async () => {
  try {
    const snapshot = await db.collection('postStats').limit(300).get();
    const statsMap = new Map();

    snapshot.forEach((doc) => {
      const data = doc.data() || {};
      const commentCount = parseInt(data.commentCount || 0, 10);
      const likeCount = parseInt(data.likeCount || 0, 10);
      const shareCount = parseInt(data.shareCount || 0, 10);

      statsMap.set(doc.id, { commentCount, likeCount, shareCount });
    });

    return statsMap;
  } catch (error) {
    console.error('[Firestore Service] Failed to fetch post stats:', error.message);
    return new Map();
  }
};

/**
 * Fetch a user's interest profile from Firestore.
 * Returns an object of tag -> score.
 */
export const getUserInterests = async (userAddress) => {
  if (!userAddress) return {};
  try {
    const doc = await db.collection('userInterests').doc(userAddress.toLowerCase()).get();
    if (!doc.exists) {
      return {};
    }

    const data = doc.data() || {};
    const interests = {};

    Object.keys(data).forEach((key) => {
      interests[key] = parseFloat(data[key] || 0);
    });

    return interests;
  } catch (error) {
    console.error(`[Firestore Service] Failed to fetch interests for ${userAddress}:`, error.message);
    return {};
  }
};

/**
 * Save user interest profile back to Firestore.
 */
export const saveUserInterests = async (userAddress, interests) => {
  if (!userAddress) return false;
  try {
    const cleanInterests = {};
    Object.keys(interests || {}).forEach((key) => {
      cleanInterests[key] = parseFloat(interests[key] || 0);
    });

    await db.collection('userInterests').doc(userAddress.toLowerCase()).set(cleanInterests, { merge: true });
    return true;
  } catch (error) {
    console.error(`[Firestore Service] Failed to save interests for ${userAddress}:`, error.message);
    return false;
  }
};

/**
 * Save AI post metadata to Firestore.
 */
export const savePostMetadata = async (postId, metadata) => {
  if (!postId) return false;
  try {
    const payload = {
      topics: metadata.topics || [],
      hashtags: metadata.hashtags || [],
      altText: metadata.altText || '',
      safe: metadata.safe !== false,
      aiGenerated: {
        hashtags: Boolean(metadata.aiGenerated?.hashtags),
        description: Boolean(metadata.aiGenerated?.description)
      }
    };

    await db.collection('postMetadata').doc(String(postId)).set(payload, { merge: true });

    // Cache in Redis for fast feed ranking matches (7 days TTL)
    await cacheSet(`metadata:${postId}`, metadata, 60 * 60 * 24 * 7);

    return true;
  } catch (err) {
    console.error('[Firestore Service] savePostMetadata failed:', err.message);
    return false;
  }
};

/**
 * Fetch AI post metadata from Firestore.
 */
export const getPostMetadata = async (postId) => {
  if (!postId) return null;
  try {
    const doc = await db.collection('postMetadata').doc(String(postId)).get();
    if (!doc.exists) {
      return null;
    }

    const data = doc.data() || {};
    return {
      topics: data.topics || [],
      hashtags: data.hashtags || [],
      altText: data.altText || '',
      safe: data.safe !== false
    };
  } catch (err) {
    console.error(`[Firestore Service] getPostMetadata failed for ${postId}:`, err.message);
    return null;
  }
};

/**
 * Index a post in Firestore from the backend search index.
 */
export const updatePostSearchIndex = async (postId, caption, hashtags = [], authorAddress = '', topics = []) => {
  if (!postId) return false;
  try {
    const terms = new Set();
    if (authorAddress) {
      terms.add(authorAddress.toLowerCase().trim());
    }
    hashtags.forEach((tag) => {
      const cleanTag = tag.toLowerCase().trim();
      if (cleanTag) {
        terms.add(cleanTag);
        if (cleanTag.startsWith('#')) {
          terms.add(cleanTag.substring(1));
        }
      }
    });
    topics.forEach((topic) => {
      const cleanTopic = topic.toLowerCase().trim();
      if (cleanTopic) {
        terms.add(cleanTopic);
      }
    });

    if (caption) {
      const words = caption.toLowerCase().split(/\s+/);
      words.forEach((word) => {
        const cleanWord = word.replace(/[^\w]/g, '').trim();
        if (cleanWord.length >= 2) {
          for (let i = 2; i <= cleanWord.length; i++) {
            terms.add(cleanWord.substring(0, i));
          }
        }
      });
    }

    const payload = {
      postId: String(postId),
      caption: caption || '',
      hashtags: hashtags.map((h) => h.toLowerCase().trim()),
      author: authorAddress.toLowerCase().trim(),
      timestamp: Date.now(),
      searchTerms: Array.from(terms)
    };

    await db.collection('posts').doc(String(postId)).set(payload, { merge: true });
    return true;
  } catch (err) {
    console.error('[Firestore Service] updatePostSearchIndex failed:', err.message);
    return false;
  }
};
