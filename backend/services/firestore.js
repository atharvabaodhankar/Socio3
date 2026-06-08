
import { cacheSet } from './redis.js';

const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'socio3-3c5a3';
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

/**
 * Fetch all post statistics (comment counts, share counts) from Firestore.
 * Returns a Map of postId -> stats object.
 */
export const getAllPostStats = async () => {
  try {
    const url = `${FIRESTORE_BASE_URL}/postStats?pageSize=300`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Firestore REST error: ${res.status}`);
    }

    const json = await res.json();
    const statsMap = new Map();

    if (json.documents) {
      json.documents.forEach((doc) => {
        // Extract postId from name: "projects/socio3-3c5a3/databases/(default)/documents/postStats/1"
        const parts = doc.name.split('/');
        const postId = parts[parts.length - 1];

        const fields = doc.fields || {};
        const commentCount = fields.commentCount ? parseInt(fields.commentCount.integerValue || '0', 10) : 0;
        const likeCount = fields.likeCount ? parseInt(fields.likeCount.integerValue || '0', 10) : 0;
        const shareCount = fields.shareCount ? parseInt(fields.shareCount.integerValue || '0', 10) : 0;

        statsMap.set(postId, { commentCount, likeCount, shareCount });
      });
    }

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
  try {
    const url = `${FIRESTORE_BASE_URL}/userInterests/${userAddress.toLowerCase()}`;
    const res = await fetch(url);
    if (res.status === 404) {
      return {}; // User interest profile doesn't exist yet
    }
    if (!res.ok) {
      throw new Error(`Firestore REST error: ${res.status}`);
    }

    const json = await res.json();
    const fields = json.fields || {};
    const interests = {};

    Object.keys(fields).forEach((key) => {
      const val = fields[key];
      // Firestore fields can have doubleValue or integerValue
      const score = val.doubleValue || val.integerValue || '0';
      interests[key] = parseFloat(score);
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
  try {
    const url = `${FIRESTORE_BASE_URL}/userInterests/${userAddress.toLowerCase()}`;
    
    // Construct Firestore fields payload
    const fields = {};
    Object.keys(interests).forEach((key) => {
      fields[key] = { doubleValue: interests[key] };
    });

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });

    if (!res.ok) {
      throw new Error(`Firestore PATCH error: ${res.status}`);
    }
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
  try {
    const url = `${FIRESTORE_BASE_URL}/postMetadata/${postId}`;
    const fields = {
      topics: {
        arrayValue: {
          values: (metadata.topics || []).map(t => ({ stringValue: t }))
        }
      },
      hashtags: {
        arrayValue: {
          values: (metadata.hashtags || []).map(h => ({ stringValue: h }))
        }
      },
      altText: { stringValue: metadata.altText || '' },
      safe: { booleanValue: metadata.safe !== false },
      aiGenerated: {
        mapValue: {
          fields: {
            hashtags: { booleanValue: !!metadata.aiGenerated?.hashtags },
            description: { booleanValue: !!metadata.aiGenerated?.description }
          }
        }
      }
    };

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });

    if (!res.ok) {
      throw new Error(`Firestore savePostMetadata error: ${res.status}`);
    }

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
  try {
    const url = `${FIRESTORE_BASE_URL}/postMetadata/${postId}`;
    const res = await fetch(url);
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      throw new Error(`Firestore getPostMetadata error: ${res.status}`);
    }

    const json = await res.json();
    const fields = json.fields || {};
    
    const topics = fields.topics?.arrayValue?.values?.map(v => v.stringValue) || [];
    const hashtags = fields.hashtags?.arrayValue?.values?.map(v => v.stringValue) || [];
    const altText = fields.altText?.stringValue || '';
    const safe = fields.safe?.booleanValue !== false;
    
    return { topics, hashtags, altText, safe };
  } catch (err) {
    console.error(`[Firestore Service] getPostMetadata failed for ${postId}:`, err.message);
    return null;
  }
};

/**
 * Index a post in Firestore from the backend search index.
 */
export const updatePostSearchIndex = async (postId, caption, hashtags, authorAddress, topics = []) => {
  try {
    const url = `${FIRESTORE_BASE_URL}/posts/${postId}`;
    
    const terms = new Set();
    if (authorAddress) {
      terms.add(authorAddress.toLowerCase().trim());
    }
    hashtags.forEach(tag => {
      const cleanTag = tag.toLowerCase().trim();
      if (cleanTag) {
        terms.add(cleanTag);
        if (cleanTag.startsWith('#')) {
          terms.add(cleanTag.substring(1));
        }
      }
    });
    topics.forEach(topic => {
      const cleanTopic = topic.toLowerCase().trim();
      if (cleanTopic) {
        terms.add(cleanTopic);
      }
    });

    if (caption) {
      const words = caption.toLowerCase().split(/\s+/);
      words.forEach(word => {
        const cleanWord = word.replace(/[^\w]/g, '').trim();
        if (cleanWord.length >= 2) {
          for (let i = 2; i <= cleanWord.length; i++) {
            terms.add(cleanWord.substring(0, i));
          }
        }
      });
    }

    const searchTermsArray = Array.from(terms);

    const fields = {
      postId: { stringValue: String(postId) },
      caption: { stringValue: caption || '' },
      hashtags: {
        arrayValue: {
          values: hashtags.map(h => ({ stringValue: h.toLowerCase().trim() }))
        }
      },
      author: { stringValue: authorAddress.toLowerCase().trim() },
      timestamp: { integerValue: String(Date.now()) },
      searchTerms: {
        arrayValue: {
          values: searchTermsArray.map(t => ({ stringValue: t }))
        }
      }
    };

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });

    if (!res.ok) {
      throw new Error(`Firestore updatePostSearchIndex error: ${res.status}`);
    }
    return true;
  } catch (err) {
    console.error('[Firestore Service] updatePostSearchIndex failed:', err.message);
    return false;
  }
};
