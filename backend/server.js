// backend/server.js
// Socio3 Backend Server — Security Hardened & Monitored
//
// Deploy: Railway (free tier, always-on)
// Local:  Static checks & in-memory test suites (no local listening server)

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { pathToFileURL } from 'node:url';
import ipfsRouter from './routes/ipfs.js';
import faucetRouter from './routes/faucet.js';
import feedRouter from './routes/feed.js';
import aiRouter from './routes/ai.js';
import payuRouter from './routes/payu.js';
import sparksRouter from './routes/sparks.js';
import { getRedisClient } from './services/redis.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Trust reverse proxy (Railway, Render, Vercel)
app.set('trust proxy', 1);

// Store Redis client on Express app
app.set('redis', getRedisClient());

// ─── Security Headers (Fix 9) ─────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginEmbedderPolicy: false
}));

// ─── CORS Configuration ───────────────────────────────────────────────────────
// Runs before the rate limiters so every response, a 429 included, carries the
// CORS headers: otherwise the browser shows a CORS error instead of the 429.
const allowedOrigins = [
  process.env.FRONTEND_ORIGIN,
  'https://socio3.app',
  'https://www.socio3.app',
  'https://socio3.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8081',
  'https://test.payu.in',
  'https://secure.payu.in'
].filter(Boolean);

// Explicitly permit payment gateway callback before generic CORS
app.use('/api/payu/callback', cors({ origin: true, credentials: true }));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, React Native, curl, Postman)
    if (!origin) return callback(null, true);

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
  exposedHeaders: ['RateLimit-Reset', 'Retry-After'],
  credentials: true
}));

// ─── Rate Limiting (Fix 9) ────────────────────────────────────────────────────

// Global rate limiter: 600 requests per 15 minutes per IP.
// Many Indian mobile users share one IP (carrier NAT), so keep this roomy;
// the tighter limits below guard the endpoints that move money.
// Render sits behind Cloudflare: key on the real client IP Cloudflare reports,
// otherwise many users behind one Cloudflare edge would share one bucket.
const clientKey = (req) => ipKeyGenerator(req.get('cf-connecting-ip') || req.ip || '');

// CORS preflights are not real work: never count them.
const isPreflight = (req) => req.method === 'OPTIONS';

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  keyGenerator: clientKey,
  skip: isPreflight,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again later', code: 'RATE_LIMIT_EXCEEDED' }
});
app.use('/api/', globalLimiter);

// Sensitive Sparks operations limiter: 40 requests per 5 minutes.
// Only writes (tip, withdraw, claim) count here: balance and history reads are
// polled by the app and are covered by the global limiter.
const sparksLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 40,
  keyGenerator: clientKey,
  skip: (req) => isPreflight(req) || req.method === 'GET',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many Sparks operations, please slow down', code: 'SPARKS_RATE_LIMIT' }
});
app.use('/api/sparks/', sparksLimiter);

// Payment initiation/callback limiter: 30 requests per 5 minutes
const payuLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 30,
  keyGenerator: clientKey,
  // PayU's own server-to-server webhook calls share PayU's IPs: don't throttle them here.
  skip: (req) => isPreflight(req) || req.path === '/webhook',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment requests, please try again later', code: 'PAYU_RATE_LIMIT' }
});
app.use('/api/payu/', payuLimiter);

// Request body parsing limits (Fix 9: prevent payload flooding)
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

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

// Production error handler — hides stack traces and internal errors (Fix 9)
app.use((err, req, res, next) => {
  console.error('[Server Internal Error]', err.stack || err.message);
  const isProd = process.env.NODE_ENV === 'production';
  res.status(err.status || 500).json({
    error: isProd ? 'Internal server error' : (err.message || 'Internal server error')
  });
});

export default app;

// ─── Start Server (Only when run directly, not when imported by test suites) ───

const isRunDirectly = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (process.env.NODE_ENV !== 'test' && isRunDirectly) {
  const { cacheTrendingFeed } = await import('./routes/feed.js');
  const { reconcileOpenPayments } = await import('./services/payuReconcile.js');

  app.listen(PORT, () => {
    console.log(`[Server] Socio3 backend running on port ${PORT}`);
    console.log(`[Server] Health: http://localhost:${PORT}/health`);

    // Start background trending pre-cacher after 5 seconds
    setTimeout(() => {
      cacheTrendingFeed().catch((err) => console.error('[Scheduler Init Error]', err));
      setInterval(() => {
        cacheTrendingFeed().catch((err) => console.error('[Scheduler Run Error]', err));
      }, 15 * 60 * 1000);
    }, 5000);

    // Settle PayU payments whose browser callback never arrived (closed tab etc.)
    setInterval(() => {
      reconcileOpenPayments().catch((err) => console.error('[PayU Reconcile Error]', err.message));
    }, 10 * 60 * 1000);
  });
}
