import { db } from '../config/firebase';
import { collection, doc, setDoc, getDocs, query, where, limit, orderBy } from 'firebase/firestore';

const POSTS_COLLECTION = 'posts';

/**
 * Generate search terms for a post to support prefix matching.
 */
const generateSearchTerms = (caption, hashtags = [], authorAddress = '') => {
  const terms = new Set();

  if (authorAddress) {
    terms.add(authorAddress.toLowerCase().trim());
  }

  // Index hashtags with and without '#'
  hashtags.forEach(tag => {
    const cleanTag = tag.toLowerCase().trim();
    if (cleanTag) {
      terms.add(cleanTag);
      if (cleanTag.startsWith('#')) {
        terms.add(cleanTag.substring(1));
      }
    }
  });

  // Extract caption words and generate prefix terms for autocomplete
  if (caption) {
    const words = caption.toLowerCase().split(/\s+/);
    words.forEach(word => {
      // Clean word from punctuation
      const cleanWord = word.replace(/[^\w]/g, '').trim();
      if (cleanWord.length >= 2) {
        // Generate prefix array (e.g. "web3" -> "we", "web", "web3")
        for (let i = 2; i <= cleanWord.length; i++) {
          terms.add(cleanWord.substring(0, i));
        }
      }
    });
  }

  return Array.from(terms);
};

/**
 * Index a post in Firestore to make it searchable.
 */
export const indexPostForSearch = async (postId, caption, hashtags = [], authorAddress = '') => {
  try {
    const postRef = doc(db, POSTS_COLLECTION, String(postId));
    const searchTerms = generateSearchTerms(caption, hashtags, authorAddress);

    await setDoc(postRef, {
      postId: String(postId),
      caption: caption || '',
      hashtags: hashtags.map(h => h.toLowerCase().trim()),
      author: authorAddress.toLowerCase().trim(),
      timestamp: Date.now(),
      searchTerms
    }, { merge: true });

    console.log(`[Search Index] Successfully indexed post ${postId}`);
  } catch (error) {
    console.error(`[Search Index] Failed to index post ${postId}:`, error.message);
  }
};

/**
 * Search posts by query string (case-insensitive contains / prefix match).
 */
export const searchPosts = async (searchQuery, maxResults = 15) => {
  try {
    const term = searchQuery.toLowerCase().trim();
    if (!term) return [];

    const postsRef = collection(db, POSTS_COLLECTION);
    const q = query(
      postsRef,
      where('searchTerms', 'array-contains', term),
      limit(maxResults)
    );

    const snap = await getDocs(q);
    const results = [];
    snap.forEach((doc) => {
      results.push(doc.data());
    });

    return results;
  } catch (error) {
    console.error('[Search Service] Post search failed:', error.message);
    return [];
  }
};
