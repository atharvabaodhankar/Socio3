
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
