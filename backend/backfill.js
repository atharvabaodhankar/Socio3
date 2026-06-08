// backend/backfill.js
import 'dotenv/config';
import { getRecentPostsPool } from './services/graph.js';
import { getPostMetadata, savePostMetadata, updatePostSearchIndex } from './services/firestore.js';
import { suggestFromText, suggestFromImage } from './services/groq.js';

const PINATA_GATEWAY_URL = process.env.PINATA_GATEWAY_URL;
const PINATA_GATEWAY_TOKEN = process.env.PINATA_GATEWAY_TOKEN;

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

const fetchFromIPFS = async (hash) => {
  if (PINATA_GATEWAY_URL && PINATA_GATEWAY_TOKEN) {
    const base = PINATA_GATEWAY_URL.startsWith('http')
      ? PINATA_GATEWAY_URL
      : `https://${PINATA_GATEWAY_URL}`;

    try {
      const res = await fetch(
        `${base}/ipfs/${hash}?pinataGatewayToken=${PINATA_GATEWAY_TOKEN}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (res.ok) return res;
    } catch (err) {
      console.warn(`[IPFS] Pinata fetch failed for hash ${hash}, trying public fallback:`, err.message);
    }
  }

  return fetch(`https://ipfs.io/ipfs/${hash}`, {
    signal: AbortSignal.timeout(10000)
  });
};

const parseIPFSResponse = async (response, hash) => {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.startsWith('image/')) {
    return { isDirectImage: true, imageHash: hash, caption: '' };
  }

  const text = await response.text();
  if (text.trim().startsWith('{')) {
    try {
      const json = JSON.parse(text);
      return {
        isDirectImage: false,
        imageHash: json.imageHash || null,
        caption: json.caption || json.description || ''
      };
    } catch {
      // Fall through
    }
  }

  return { isDirectImage: true, imageHash: hash, caption: '' };
};

async function runBackfill() {
  console.log('=== Starting Socio3 Historical Posts AI Backfill ===');
  
  // 1. Fetch recent posts pool
  console.log('Fetching posts from Subgraph...');
  const posts = await getRecentPostsPool(150);
  console.log(`Found ${posts.length} posts in subgraph.`);

  let enrichedCount = 0;
  let skippedCount = 0;

  for (const post of posts) {
    const postId = post.id;
    console.log(`\nProcessing post ID: ${postId} (IPFS Hash: ${post.ipfsHash})`);

    try {
      // Check if metadata already exists in Firestore
      const existingMeta = await getPostMetadata(postId);
      if (existingMeta && existingMeta.topics && existingMeta.topics.length > 0) {
        console.log(`Post ${postId} already has metadata. Skipping.`);
        skippedCount++;
        continue;
      }

      console.log(`Post ${postId} has no metadata. Resolving IPFS content...`);
      const ipfsRes = await fetchFromIPFS(post.ipfsHash);
      if (!ipfsRes.ok) {
        console.warn(`Failed to fetch IPFS metadata for post ${postId}. Status: ${ipfsRes.status}`);
        continue;
      }

      const ipfsData = await parseIPFSResponse(ipfsRes, post.ipfsHash);
      const caption = ipfsData.caption || '';
      const imageHash = ipfsData.imageHash;
      const authorAddress = post.author?.id || '';

      console.log(`- Resolved caption: "${caption}"`);
      console.log(`- Resolved image hash: ${imageHash || 'None'}`);

      const imageUrl = imageHash ? getIPFSUrlHelper(imageHash) : null;

      // Parallel safety check and Groq metadata pipelines
      let jigsawSafetyPromise = Promise.resolve({ safe: true });
      let groqMetadataPromise = Promise.resolve({ description: '', hashtags: [], topics: [], altText: '' });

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
            return { safe: true };
          });
      }

      if (imageUrl) {
        groqMetadataPromise = suggestFromImage(imageUrl, caption);
      } else if (caption) {
        groqMetadataPromise = suggestFromText(caption).then(res => ({
          description: '',
          hashtags: res.hashtags,
          topics: res.topics,
          altText: ''
        }));
      }

      const [safetyResult, groqResult] = await Promise.all([
        jigsawSafetyPromise,
        groqMetadataPromise
      ]);

      const userHashtags = caption ? (caption.match(/#[a-zA-Z0-9_]+/g) || []).map(h => h.trim()) : [];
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

      console.log(`Generated topics:`, metadata.topics);
      console.log(`Generated hashtags:`, metadata.hashtags);
      console.log(`Generated alt text: "${metadata.altText}"`);
      console.log(`Safety status: ${metadata.safe ? 'Safe' : 'NSFW'}`);

      // Save to Firestore and cache in Redis
      await savePostMetadata(postId, metadata);

      // Update backend search index
      await updatePostSearchIndex(postId, caption || groqResult.description || '', hashtags, authorAddress, groqResult.topics);

      console.log(`Post ${postId} metadata backfilled successfully.`);
      enrichedCount++;

      // Small throttle to stay well within rate limits
      await new Promise(r => setTimeout(r, 1000));
    } catch (err) {
      console.error(`Error backfilling post ${postId}:`, err.message);
    }
  }

  console.log(`\n=== Backfill Summary ===`);
  console.log(`Successfully enriched: ${enrichedCount}`);
  console.log(`Skipped (already exist): ${skippedCount}`);
}

runBackfill().catch(console.error);
