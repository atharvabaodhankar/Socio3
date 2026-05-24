import { useState, useEffect } from 'react';
import { getTrendingCreators as getTrendingCreatorsFromGraph, getTrendingPosts } from '../services/graphService';
import { getIPFSUrl, fetchPostMetadata } from '../config/pinata';

/**
 * useTrendingCreators — replaces the old version that required posts[] + provider.
 * Now queries The Graph directly: one request, sorted by followerCount on-chain.
 *
 * @param {string|null} currentUserAddress - exclude this address from results
 * @param {number}      limit              - how many creators to return
 */
export const useTrendingCreators = (currentUserAddress = null, limit = 5) => {
  const [trendingCreators, setTrendingCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTrendingCreators = async () => {
    try {
      setLoading(true);
      setError(null);

      // The Graph returns users ordered by followerCount desc — no RPC calls
      const creators = await getTrendingCreatorsFromGraph(limit, currentUserAddress);

      // Normalize to the shape that Home.jsx and Explore.jsx expect:
      // { address, followerCount, profile: { exists, username, displayName, profileImage } }
      const normalised = await Promise.all(creators.map(async u => {
        let profileImage = null;
        let displayName = u.username || null;

        if (u.profileIpfsHash) {
          try {
            const metadata = await fetchPostMetadata(u.profileIpfsHash);
            if (metadata) {
              profileImage = metadata.profileImage || null;
              if (metadata.displayName) {
                displayName = metadata.displayName;
              }
            }
          } catch (e) {
            console.warn('[useTrendingCreators] Error fetching metadata:', e);
          }
        }

        return {
          address: u.id,
          followerCount: Number(u.followerCount || 0),
          profile: {
            exists: !!(u.username || u.profileIpfsHash),
            username: u.username || null,
            displayName: displayName,
            profileImage: profileImage,
          }
        };
      }));

      setTrendingCreators(normalised);
    } catch (err) {
      console.error('[useTrendingCreators] Error:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrendingCreators();
  }, [currentUserAddress, limit]);

  return {
    trendingCreators,
    loading,
    error,
    refreshTrendingCreators: loadTrendingCreators
  };
};

/**
 * useTopPosts — replaces the old version that sorted posts[] client-side.
 * Now queries The Graph for posts ordered by likesCount desc.
 *
 * @param {number} limit - how many top posts to return
 */
export const useTopPosts = (limit = 9) => {
  const [topPosts, setTopPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTopPosts = async () => {
    try {
      setLoading(true);
      setError(null);

      const graphPosts = await getTrendingPosts(limit);

      // Enrich with IPFS metadata
      const enriched = await Promise.all(
        graphPosts.map(async (post) => {
          let caption = '';
          let imageUrl = getIPFSUrl(post.ipfsHash);

          try {
            const metadata = await fetchPostMetadata(post.ipfsHash);
            if (metadata) {
              caption = metadata.caption || metadata.description || '';
              imageUrl = metadata.imageUrl || imageUrl;
            }
          } catch { /* silent */ }

          return {
            id: parseInt(post.id),
            author: post.author.id,
            ipfsHash: post.ipfsHash,
            imageUrl,
            caption,
            timestamp: new Date(Number(post.timestamp) * 1000),
            likes: Number(post.likesCount),
            tips: parseFloat(post.tipsTotal || '0'),
            authorUsername: post.author.username || null,
            authorProfileHash: post.author.profileIpfsHash || null,
            followerCount: Number(post.author.followerCount || 0),
          };
        })
      );

      setTopPosts(enriched);
    } catch (err) {
      console.error('[useTopPosts] Error:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopPosts();
  }, [limit]);

  return {
    topPosts,
    loading,
    error,
    refreshTopPosts: loadTopPosts
  };
};