import { db } from '../config/firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit,
  updateDoc,
  deleteDoc,
  startAfter,
  serverTimestamp 
} from 'firebase/firestore';

const USERS_COLLECTION = 'users';

// Helper to pre-generate all case-insensitive prefix search terms
const generateSearchTerms = (profile, address) => {
  const terms = new Set();
  
  if (address) {
    terms.add(address.toLowerCase());
  }
  
  const addPrefixes = (str) => {
    if (!str) return;
    const cleanStr = str.toLowerCase().trim();
    if (!cleanStr) return;
    
    // Prefix for the entire string (e.g. "suraj nohara" -> "s", "su", "sur"...)
    for (let i = 1; i <= cleanStr.length; i++) {
      terms.add(cleanStr.substring(0, i));
    }
    
    // Prefixes for each word individually (so search by last name works)
    const words = cleanStr.split(/\s+/);
    if (words.length > 1) {
      words.forEach(word => {
        for (let i = 1; i <= word.length; i++) {
          terms.add(word.substring(0, i));
        }
      });
    }
  };
  
  addPrefixes(profile.username);
  addPrefixes(profile.displayName);
  
  // Extract words from bio (greater than 2 letters) and add them as terms
  if (profile.bio) {
    const bioWords = profile.bio.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    bioWords.forEach(word => {
      terms.add(word);
    });
  }
  
  return Array.from(terms);
};

// Create or update user mapping
export const createUserMapping = async (address, profile) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, address.toLowerCase());
    
    const userData = {
      address: address.toLowerCase(),
      username: profile.username || '',
      displayName: profile.displayName || '',
      bio: profile.bio || '',
      website: profile.website || '',
      twitter: profile.twitter || '',
      profileImage: profile.profileImage || '',
      coverImage: profile.coverImage || '',
      updatedAt: serverTimestamp(),
      // Create searchable fields for better querying
      searchTerms: generateSearchTerms(profile, address)
    };

    await setDoc(userRef, userData, { merge: true });
    console.log('User mapping created/updated:', address);
    return userData;
  } catch (error) {
    console.error('Error creating user mapping:', error);
    throw error;
  }
};

// Get user by address
export const getUserByAddress = async (address) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, address.toLowerCase());
    const userSnap = await getDoc(userRef);
    
    if (userSnap.exists()) {
      return userSnap.data();
    }
    return null;
  } catch (error) {
    console.error('Error getting user by address:', error);
    throw error;
  }
};

// Search users by various criteria
export const searchUsers = async (searchQuery, maxResults = 10) => {
  try {
    const searchTerm = searchQuery.toLowerCase().trim();
    
    if (!searchTerm) return [];

    // If it's an address, search directly
    if (searchTerm.match(/^0x[a-fA-F0-9]{40}$/)) {
      const user = await getUserByAddress(searchTerm);
      return user ? [user] : [];
    }

    const usersRef = collection(db, USERS_COLLECTION);
    
    // Single, case-insensitive prefix & partial match query using pre-computed searchTerms!
    const q = query(
      usersRef,
      where('searchTerms', 'array-contains', searchTerm),
      limit(maxResults)
    );

    const snap = await getDocs(q);
    const results = [];
    snap.forEach(doc => {
      const data = doc.data();
      results.push({
        ...data,
        matchType: data.username?.toLowerCase() === searchTerm ? 'username' : 'displayName'
      });
    });

    return results;
  } catch (error) {
    console.error('Error searching users:', error);
    throw error;
  }
};

// Get all users (for admin purposes, with pagination)
export const getAllUsers = async (lastDoc = null, pageSize = 20) => {
  try {
    const usersRef = collection(db, USERS_COLLECTION);
    let q = query(
      usersRef,
      orderBy('updatedAt', 'desc'),
      limit(pageSize)
    );

    if (lastDoc) {
      q = query(
        usersRef,
        orderBy('updatedAt', 'desc'),
        startAfter(lastDoc),
        limit(pageSize)
      );
    }

    const snapshot = await getDocs(q);
    const users = [];
    
    snapshot.forEach(doc => {
      users.push(doc.data());
    });

    return {
      users,
      lastDoc: snapshot.docs[snapshot.docs.length - 1] || null,
      hasMore: snapshot.docs.length === pageSize
    };
  } catch (error) {
    console.error('Error getting all users:', error);
    throw error;
  }
};

// Update user stats (follower count, post count, etc.)
export const updateUserStats = async (address, stats) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, address.toLowerCase());
    await updateDoc(userRef, {
      ...stats,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating user stats:', error);
    throw error;
  }
};

// Delete user mapping
export const deleteUserMapping = async (address) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, address.toLowerCase());
    await deleteDoc(userRef);
    console.log('User mapping deleted:', address);
  } catch (error) {
    console.error('Error deleting user mapping:', error);
    throw error;
  }
};