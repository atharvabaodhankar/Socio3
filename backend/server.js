// backend/server.js
// Socio3 Backend Server
//
// Services:
//   GET  /api/ipfs/:hash  — IPFS metadata with Redis cache
//   POST /api/faucet      — Faucet proxy (password stays server-side)
//   GET  /api/faucet/status
//   GET  /health          — health check for Railway
//
// Deploy: Railway (free tier, always-on)
// Local:  node server.js  (or: npm run dev for nodemon)

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import ipfsRouter from './routes/ipfs.js';
import faucetRouter from './routes/faucet.js';
import feedRouter from './routes/feed.js';
import aiRouter from './routes/ai.js';
import payuRouter from './routes/payu.js';
import sparksRouter from './routes/sparks.js';
import { getRedisClient } from './services/redis.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// Store Redis client on Express app
app.set('redis', getRedisClient());

// ─── Middleware ───────────────────────────────────────────────────────────────

// CORS — allow frontend origin only
// In development: also allow localhost:5173 (Vite default)
const allowedOrigins = [
  process.env.FRONTEND_ORIGIN,           // production Vercel URL
  'https://socio3.app',                   // custom domain
  'https://www.socio3.app',
  'https://socio3.vercel.app',
  'http://localhost:5173',                // Vite dev server
  'http://localhost:3000',
  'https://test.payu.in',
  'https://secure.payu.in',
].filter(Boolean);

// Explicitly permit payment gateway callback before generic CORS
app.use('/api/payu/callback', cors({ origin: true, credentials: true }));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    
    // Check if origin is in explicit list or is a Socio3 domain/preview deployment
    const isAllowed = allowedOrigins.includes(origin) || 
                     origin.endsWith('.socio3.app') || 
                     origin.endsWith('.payu.in') || 
                     origin.endsWith('.payu.com') || 
                     /^https:\/\/socio3(-[a-zA-Z0-9_-]+)?\.vercel\.app$/.test(origin);

    if (isAllowed) {
      callback(null, true);
    } else {
      console.warn(`[CORS] Request blocked from origin: ${origin}`);
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));


app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check — Railway uses this to confirm the server is running
app.get('/health', async (req, res) => {
  const redis = getRedisClient();
  let redisStatus = 'disabled';

  if (redis) {
    try {
      await redis.ping();
      redisStatus = 'connected';
    } catch {
      redisStatus = 'error';
    }
  }

  res.status(200).json({
    status: 'ok',
    service: 'socio3-backend',
    redis: redisStatus,
    timestamp: new Date().toISOString()
  });
});

app.use('/api/ipfs',   ipfsRouter);
app.use('/api/faucet', faucetRouter);
app.use('/api/feed',   feedRouter);
app.use('/api/ai',     aiRouter);
app.use('/api/payu',   payuRouter);
app.use('/api/sparks', sparksRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('[Server] Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────

import { cacheTrendingFeed } from './routes/feed.js';

app.listen(PORT, () => {
  console.log(`[Server] Socio3 backend running on port ${PORT}`);
  console.log(`[Server] Health: http://localhost:${PORT}/health`);

  // Start the background trending pre-cacher after 5 seconds to let Redis establish connection
  setTimeout(() => {
    cacheTrendingFeed().catch(err => console.error('[Scheduler Init Error]', err));
    // Refresh trending cache every 15 minutes
    setInterval(() => {
      cacheTrendingFeed().catch(err => console.error('[Scheduler Run Error]', err));
    }, 15 * 60 * 1000);
  }, 5000);
});
