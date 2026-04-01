// backend/services/redis.js
// Redis client using @upstash/redis (REST API)
//
// Uses UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN from env.
// No TCP connection needed — each call is an authenticated HTTPS request.

import { Redis } from '@upstash/redis';

let client = null;

export const getRedisClient = () => {
  if (client) return client;

  const url   = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn('[Redis] UPSTASH_REDIS_REST_URL or TOKEN not set — caching disabled');
    return null;
  }

  client = new Redis({ url, token });
  console.log('[Redis] Upstash REST client initialized');
  return client;
};

export const cacheGet = async (key) => {
  const redis = getRedisClient();
  if (!redis) return null;

  try {
    // @upstash/redis auto-parses JSON
    return await redis.get(key);
  } catch (err) {
    console.error('[Redis] GET failed:', err.message);
    return null;
  }
};

export const cacheSet = async (key, value, ttlSeconds) => {
  const redis = getRedisClient();
  if (!redis) return false;

  try {
    await redis.set(key, value, { ex: ttlSeconds });
    return true;
  } catch (err) {
    console.error('[Redis] SET failed:', err.message);
    return false;
  }
};
