import express from 'express';
import { getRecentPostsPool, getFollowingList, getPostById } from '../services/graph.js';
import { getAllPostStats, getUserInterests, saveUserInterests, getPostMetadata } from '../services/firestore.js';
import { cacheGet, cacheSet } from '../services/redis.js';

const router = express.Router();

const TRENDING_CACHE_KEY = 'feed:trending';
const TRENDING_TTL = 900; // 15 minutes in seconds

/**
 * GET /api/feed/trending
 * Serves trending posts based on engagement and recency.
 */
router.get('/trending', async (req, res) => {
  try {
    // Check Redis cache
    const cached = await cacheGet(TRENDING_CACHE_KEY);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    res.setHeader('X-Cache', 'MISS');

    // Fetch pool of recent posts from The Graph
    const posts = await getRecentPostsPool(150);
    
    // Fetch comment/like/share counts from Firestore
    const statsMap = await getAllPostStats();

    // Map and score posts
    const scoredPosts = posts.map((post) => {
      const stats = statsMap.get(post.id) || { commentCount: 0, likeCount: 0, shareCount: 0 };
      const commentCount = stats.commentCount;

      // Calculate age in hours
      const ageHours = (Date.now() / 1000 - parseInt(post.timestamp)) / 3600;
      const hoursSincePosted = Math.max(ageHours, 0.1); // Prevent divide by zero

      // Calculate trending score
      // Formula: (likes + comments * 3 + tips * 10) / hoursSincePosted
      const likes = parseInt(post.likesCount || '0', 10);
      const tips = parseFloat(post.tipsTotal || '0');
      const score = (likes + (commentCount * 3) + (tips * 10)) / hoursSincePosted;

      return {
        ...post,
        commentCount,
        trendingScore: score
      };
    });

    // Sort by trending score descending
    scoredPosts.sort((a, b) => b.trendingScore - a.trendingScore);

    // Save to Redis cache
    await cacheSet(TRENDING_CACHE_KEY, scoredPosts, TRENDING_TTL);

    return res.json(scoredPosts);
  } catch (error) {
    console.error('[Feed Route] Trending fetch failed:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve trending feed', details: error.message });
  }
});

/**
 * GET /api/feed/ranked
 * Serves Instagram-style personalized ranked feed.
 */
router.get('/ranked', async (req, res) => {
  const { userAddress } = req.query;

  if (!userAddress) {
    return res.status(400).json({ error: 'userAddress query parameter is required' });
  }

  const userKey = userAddress.toLowerCase();
  const cacheKey = `feed:ranked:${userKey}`;
  const feedTtl = 120; // 2 minutes in seconds

  try {
    // Check Redis cache
    const cached = await cacheGet(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cached);
    }

    res.setHeader('X-Cache', 'MISS');

    // Fetch data in parallel
    const [posts, statsMap, followingList, userInterests] = await Promise.all([
      getRecentPostsPool(150),
      getAllPostStats(),
      getFollowingList(userKey),
      getUserInterests(userKey)
    ]);

    // Fetch AI post metadata from Redis (using MGET for O(1) bulk fetch)
    const postIds = posts.map(p => p.id);
    const redis = req.app.get('redis');
    let metadataList = [];
    if (redis && postIds.length > 0) {
      try {
        metadataList = await redis.mget(postIds.map(id => `metadata:${id}`));
      } catch (err) {
        console.warn('[Feed Route] Failed to fetch metadata from Redis:', err.message);
      }
    }
    const metadataMap = new Map();
    metadataList.forEach((meta, idx) => {
      if (meta) {
        metadataMap.set(postIds[idx], meta);
      }
    });

    // Calculate raw engagement values for normalization
    const rawEngagementValues = posts.map((post) => {
      const stats = statsMap.get(post.id) || { commentCount: 0 };
      const commentCount = stats.commentCount;
      const likes = parseInt(post.likesCount || '0', 10);
      const tips = parseFloat(post.tipsTotal || '0');
      return likes + (commentCount * 2) + (tips * 5);
    });

    const maxEngagement = rawEngagementValues.length > 0 ? Math.max(...rawEngagementValues) : 0;

    // Map and score posts
    const rankedPosts = posts.map((post, idx) => {
      const stats = statsMap.get(post.id) || { commentCount: 0 };
      const commentCount = stats.commentCount;
      const author = post.author.id.toLowerCase();

      // 1. EngagementScore (30% weight) - Normalized to 0-100
      const rawEngagement = rawEngagementValues[idx];
      const engagementScore = maxEngagement > 0 ? (rawEngagement / maxEngagement) * 100 : 0;

      // 2. RelationshipScore (20% weight)
      const isFollowed = followingList.includes(author);
      const relationshipScore = isFollowed ? 100 : 0;

      // 3. InterestScore (35% weight)
      // Accumulate score for matching hashtags and topics
      let interestSum = 0;
      const hashtags = post.hashtags || [];
      hashtags.forEach((tag) => {
        interestSum += userInterests[tag.toLowerCase()] || 0;
      });

      // Add AI topics matching
      const postMeta = metadataMap.get(post.id);
      let parsedMeta = postMeta;
      if (typeof postMeta === 'string') {
        try { parsedMeta = JSON.parse(postMeta); } catch {}
      }
      if (parsedMeta && Array.isArray(parsedMeta.topics)) {
        parsedMeta.topics.forEach((topic) => {
          interestSum += userInterests[topic.toLowerCase()] || 0;
        });
      }

      const interestScore = Math.min(interestSum, 100); // Caps interest score at 100

      // 4. RecencyScore (15% weight)
      const ageHours = (Date.now() / 1000 - parseInt(post.timestamp)) / 3600;
      const hoursSincePosted = Math.max(ageHours, 0);
      // RecencyScore decays over time: 100 at 0 hours, ~50 at 1 hour, ~9 at 10 hours
      const recencyScore = 100 / (1 + hoursSincePosted);

      // Final Score
      const feedScore = (interestScore * 0.35) + 
                        (engagementScore * 0.30) + 
                        (relationshipScore * 0.20) + 
                        (recencyScore * 0.15);

      return {
        ...post,
        commentCount,
        feedScore
      };
    });

    // Sort by feedScore descending
    rankedPosts.sort((a, b) => b.feedScore - a.feedScore);

    // Save to Redis cache
    await cacheSet(cacheKey, rankedPosts, feedTtl);

    return res.json(rankedPosts);
  } catch (error) {
    console.error('[Feed Route] Ranked fetch failed:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve ranked feed', details: error.message });
  }
});

/**
 * POST /api/feed/interaction
 * Logs user interaction to build User Interest Profiles.
 */
router.post('/interaction', async (req, res) => {
  const { userAddress, postId, interactionType } = req.body;

  if (!userAddress || !interactionType) {
    return res.status(400).json({ error: 'userAddress and interactionType are required' });
  }

  try {
    // Weights: view (1), like (3), comment (5), tip (10)
    let weight = 1;
    switch (interactionType.toLowerCase()) {
      case 'like':
        weight = 3;
        break;
      case 'comment':
        weight = 5;
        break;
      case 'tip':
        weight = 10;
        break;
      case 'view':
      default:
        weight = 1;
        break;
    }

    // If postId is provided, fetch post details & AI topics
    if (postId) {
      const redis = req.app.get('redis');
      let topics = [];

      // 1. Try to load AI topics from Redis first
      if (redis) {
        try {
          const cachedMeta = await redis.get(`metadata:${postId}`);
          let parsedMeta = cachedMeta;
          if (typeof cachedMeta === 'string') {
            try { parsedMeta = JSON.parse(cachedMeta); } catch {}
          }
          if (parsedMeta && Array.isArray(parsedMeta.topics)) {
            topics = parsedMeta.topics;
          }
        } catch (err) {
          console.warn('[Interaction Logger] Failed to fetch metadata from Redis:', err.message);
        }
      }

      // 2. Fallback to Firestore if not cached
      if (topics.length === 0) {
        try {
          const fsMeta = await getPostMetadata(postId);
          if (fsMeta) {
            topics = fsMeta.topics || [];
            if (redis) {
              await redis.set(`metadata:${postId}`, fsMeta, { ex: 60 * 60 * 24 * 7 });
            }
          }
        } catch (fsErr) {
          console.warn('[Interaction Logger] Firestore metadata fetch failed:', fsErr.message);
        }
      }

      const userInterests = await getUserInterests(userAddress);

      // Log post hashtags
      const post = await getPostById(postId);
      if (post && post.hashtags) {
        post.hashtags.forEach((tag) => {
          const cleanTag = tag.toLowerCase().trim();
          userInterests[cleanTag] = (userInterests[cleanTag] || 0) + weight;
        });
      }

      // Log AI topics
      topics.forEach((topic) => {
        const cleanTopic = topic.toLowerCase().trim();
        userInterests[cleanTopic] = (userInterests[cleanTopic] || 0) + weight;
      });

      // Save interests back to Firestore
      await saveUserInterests(userAddress, userInterests);
      
      // Clear user's cached ranked feed since interest profile has changed
      if (redis) {
        const cacheKey = `feed:ranked:${userAddress.toLowerCase()}`;
        await redis.del(cacheKey);
      }
    }

    return res.json({ success: true, message: `Logged ${interactionType} interaction successfully` });
  } catch (error) {
    console.error('[Feed Route] Log interaction failed:', error.message);
    return res.status(500).json({ error: 'Failed to log interaction', details: error.message });
  }
});

export const cacheTrendingFeed = async () => {
  try {
    console.log('[Scheduler] Pre-caching trending feed...');
    const posts = await getRecentPostsPool(150);
    const statsMap = await getAllPostStats();

    const scoredPosts = posts.map((post) => {
      const stats = statsMap.get(post.id) || { commentCount: 0 };
      const commentCount = stats.commentCount;
      const ageHours = (Date.now() / 1000 - parseInt(post.timestamp)) / 3600;
      const hoursSincePosted = Math.max(ageHours, 0.1);

      const likes = parseInt(post.likesCount || '0', 10);
      const tips = parseFloat(post.tipsTotal || '0');
      const score = (likes + (commentCount * 3) + (tips * 10)) / hoursSincePosted;

      return {
        ...post,
        commentCount,
        trendingScore: score
      };
    });

    scoredPosts.sort((a, b) => b.trendingScore - a.trendingScore);
    await cacheSet(TRENDING_CACHE_KEY, scoredPosts, TRENDING_TTL);
    console.log('[Scheduler] Trending feed successfully cached.');
  } catch (error) {
    console.error('[Scheduler] Pre-caching trending feed failed:', error.message);
  }
};

export default router;
