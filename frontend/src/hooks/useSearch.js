import { useState, useEffect } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getUserProfile } from '../services/profileService';
import { 
  searchUsers as searchUsersFirebase,
  createUserMapping 
} from '../services/userMappingService';
import { searchUsersInGraph } from '../services/graphService';

export const useSearch = () => {
  const { provider } = useWeb3();
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const searchUsers = async (queryText) => {
    if (!queryText.trim()) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const results = [];
      const seenAddresses = new Set();

      // 1. Search in Firestore (instant, matches presence, bio, names)
      try {
        const firebaseResults = await searchUsersFirebase(queryText, 10);
        for (const user of firebaseResults) {
          const addr = user.address.toLowerCase();
          seenAddresses.add(addr);

          try {
            const profile = await getUserProfile(provider, user.address);
            results.push({
              address: user.address,
              profile: profile || {
                username: user.username,
                displayName: user.displayName,
                bio: user.bio,
                website: user.website,
                twitter: user.twitter,
                profileImage: user.profileImage,
                exists: true,
                userAddress: user.address
              },
              matchType: user.matchType
            });
          } catch (err) {
            results.push({
              address: user.address,
              profile: {
                username: user.username,
                displayName: user.displayName,
                bio: user.bio,
                website: user.website,
                twitter: user.twitter,
                profileImage: user.profileImage,
                exists: true,
                userAddress: user.address
              },
              matchType: user.matchType
            });
          }
        }
      } catch (firebaseError) {
        console.warn('Firebase search failed:', firebaseError);
      }

      // 2. Search in The Graph (ultimate on-chain source of truth fallback)
      try {
        const graphResults = await searchUsersInGraph(queryText, 10);
        for (const graphUser of graphResults) {
          const addr = graphUser.id.toLowerCase();
          
          if (!seenAddresses.has(addr)) {
            seenAddresses.add(addr);
            
            // Fetch profile using graph data (Graph indexes on-chain IPFS hash)
            try {
              const profile = await getUserProfile(provider, graphUser.id);
              results.push({
                address: graphUser.id,
                profile,
                matchType: 'username'
              });

              // Self-healing: Proactively register/heal in Firestore in background
              if (profile && profile.exists) {
                createUserMapping(graphUser.id, profile).catch(e => 
                  console.warn('[Self-Healing] Background Firestore sync failed for:', graphUser.id, e)
                );
              }
            } catch (err) {
              console.warn('[Self-Healing] Failed to resolve IPFS metadata for on-chain user:', graphUser.id, err);
            }
          }
        }
      } catch (graphError) {
        console.warn('Graph search fallback failed:', graphError);
      }

      // 3. Direct Address Search (if valid Ethereum address format)
      if (queryText.match(/^0x[a-fA-F0-9]{40}$/)) {
        const addr = queryText.toLowerCase();
        if (!seenAddresses.has(addr)) {
          try {
            const profile = await getUserProfile(provider, queryText);
            if (profile && profile.exists) {
              results.push({
                address: addr,
                profile,
                matchType: 'address'
              });

              // Self-healing: register address mapping in background
              createUserMapping(addr, profile).catch(e => {});
            }
          } catch (error) {
            console.log('Profile not found for address:', queryText);
          }
        }
      }

      setSearchResults(results);
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to search users. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setSearchResults([]);
    setError(null);
  };

  return {
    searchResults,
    loading,
    error,
    searchUsers,
    clearSearch
  };
};