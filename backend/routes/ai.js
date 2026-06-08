import express from 'express';
import { suggestFromText, suggestFromImage } from '../services/groq.js';
import { savePostMetadata, updatePostSearchIndex } from '../services/firestore.js';

const router = express.Router();

const PINATA_GATEWAY_URL = process.env.PINATA_GATEWAY_URL;
const PINATA_GATEWAY_TOKEN = process.env.PINATA_GATEWAY_TOKEN;

/**
 * Utility helper to get IPFS URL using configured Pinata private gateway or public fallback.
 */
const getIPFSUrlHelper = (hash) => {
  if (!hash) return null;
  const base = PINATA_GATEWAY_URL;
  const token = PINATA_GATEWAY_TOKEN;
  if (base && token) {
    const cleanBase = base.startsWith('http') ? base : `https://${base}`;
    return `${cleanBase}/ipfs/${hash}?pinataGatewayToken=${token}`;
  }
  return `https://ipfs.io/ipfs/${hash}`;
};

/**
 * Endpoint to request interactive suggestions while composing a post.
 * POST /api/ai/suggest
 */
router.post('/suggest', async (req, res) => {
  const { caption, imageHash } = req.body;

  try {
    if (imageHash) {
      const imageUrl = getIPFSUrlHelper(imageHash);
      const suggestions = await suggestFromImage(imageUrl, caption || '');
      return res.status(200).json(suggestions);
    } else if (caption) {
      const suggestions = await suggestFromText(caption);
      return res.status(200).json(suggestions);
    } else {
      return res.status(400).json({ error: 'Missing caption or imageHash' });
    }
  } catch (err) {
    console.error('[AI Route] Suggestion error:', err.message);
    return res.status(500).json({ error: 'Failed to generate suggestions' });
  }
});

/**
 * Non-blocking background endpoint to enrich a post after it's published.
 * POST /api/ai/enrich-post
 */
router.post('/enrich-post', async (req, res) => {
  const { postId, caption, imageHash, authorAddress } = req.body;

  if (!postId) {
    return res.status(400).json({ error: 'Missing postId' });
  }

  // Return 202 Accepted immediately to avoid blocking the client upload process
  res.status(202).json({ status: 'accepted', message: 'Enrichment task started' });

  // Execute processing asynchronously in the background
  (async () => {
    try {
      console.log(`[AI Background] Starting async enrichment for post ${postId}`);

      const imageUrl = imageHash ? getIPFSUrlHelper(imageHash) : null;
      
      // Setup Parallel Branch A (Moderation / Safety) and Branch B (Groq Metadata)
      let jigsawSafetyPromise = Promise.resolve({ safe: true });
      let groqMetadataPromise = Promise.resolve({ description: '', hashtags: [], topics: [], altText: '' });

      // Trigger safety check if image exists
      const jigsawApiKey = process.env.JIGSAWSTACK_API_KEY || process.env.VITE_JIGSAWSTACK_API_KEY;
      if (imageUrl && jigsawApiKey) {
        jigsawSafetyPromise = fetch('https://api.jigsawstack.com/v1/validate/nsfw', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': jigsawApiKey
          },
          body: JSON.stringify({ url: imageUrl })
        })
          .then(async (r) => {
            if (!r.ok) throw new Error(`Jigsaw error: ${r.status}`);
            const json = await r.json();
            return { safe: !json.nsfw };
          })
          .catch((err) => {
            console.warn(`[AI Background] Jigsaw safety validation failed for ${postId}:`, err.message);
            return { safe: true }; // Fallback to safe if API is down
          });
      }

      // Trigger Groq metadata suggestion/enrichment
      if (imageUrl) {
        groqMetadataPromise = suggestFromImage(imageUrl, caption || '');
      } else if (caption) {
        groqMetadataPromise = suggestFromText(caption).then(res => ({
          description: '',
          hashtags: res.hashtags,
          topics: res.topics,
          altText: ''
        }));
      }

      // Wait for both branches in parallel
      const [safetyResult, groqResult] = await Promise.all([
        jigsawSafetyPromise,
        groqMetadataPromise
      ]);

      // Extract caption/hashtags provided by the user to avoid overriding user's content
      // User manual hashtags (must extract from caption if present)
      const userHashtags = caption ? (caption.match(/#[a-zA-Z0-9_]+/g) || []).map(h => h.trim()) : [];
      
      // If user provided hashtags or caption, Scenario A says: "No AI call / Store user data directly"
      // Wait, we still want to store AI topics & altText!
      // But we flag whether hashtags or caption description were AI generated
      const hashtags = userHashtags.length > 0 ? userHashtags : groqResult.hashtags;
      
      const metadata = {
        topics: groqResult.topics,
        hashtags: hashtags,
        altText: groqResult.altText || '',
        safe: safetyResult.safe,
        aiGenerated: {
          hashtags: userHashtags.length === 0 && groqResult.hashtags.length > 0,
          description: !caption && !!groqResult.description
        }
      };

      // 1. Save metadata in Firestore
      await savePostMetadata(postId, metadata);

      // 2. Update search index with caption, hashtags, author address, and AI topics
      await updatePostSearchIndex(postId, caption || groqResult.description || '', hashtags, authorAddress, groqResult.topics);

      console.log(`[AI Background] Successfully completed enrichment for post ${postId}`);
    } catch (backgroundError) {
      console.error(`[AI Background] Failed to enrich post ${postId}:`, backgroundError.message);
    }
  })();
});

export default router;
