import express from 'express';
import { getRecentPostsPool, getFollowingList, getPostById } from '../services/graph.js';
import { getAllPostStats, getUserInterests, saveUserInterests } from '../services/firestore.js';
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
      // Accumulate score for matching hashtags
      let interestSum = 0;
      const hashtags = post.hashtags || [];
      hashtags.forEach((tag) => {
        interestSum += userInterests[tag.toLowerCase()] || 0;
      });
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

    // If postId is provided, fetch post hashtags from The Graph
    if (postId) {
      const post = await getPostById(postId);
      if (post && post.hashtags && post.hashtags.length > 0) {
        const userInterests = await getUserInterests(userAddress);

        post.hashtags.forEach((tag) => {
          const cleanTag = tag.toLowerCase().trim();
          userInterests[cleanTag] = (userInterests[cleanTag] || 0) + weight;
        });

        // Save interests back to Firestore
        await saveUserInterests(userAddress, userInterests);
        
        // Also clear user's cached ranked feed since interest profile has changed
        const cacheKey = `feed:ranked:${userAddress.toLowerCase()}`;
        const redisKey = `ipfs:${userAddress.toLowerCase()}`; // Wait, the key is feed:ranked:${userAddress.toLowerCase()}
        // To keep it simple, we don't necessarily delete the cache here or we can delete it via a simple redis action if we want.
        // Let's delete the cached ranked feed to ensure they see interest updates on next refresh!
        const redis = req.app.get('redis');
        if (redis) {
          await redis.del(cacheKey);
        }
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
