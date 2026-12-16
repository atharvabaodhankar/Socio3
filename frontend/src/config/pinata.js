import imageCompression from 'browser-image-compression';

import { authHeaders, SERVER_URL } from '../services/authToken';

// Uploads go through the backend (/api/ipfs/upload): it holds the Pinata and
// JigsawStack keys, checks the user's login, and runs NSFW moderation.
// The browser never sees those keys.

/**
 * Upload a File/Blob to IPFS via the backend.
 * Returns { success: true, ipfsHash } or { success: false, error, nsfw? }.
 */
export const uploadFileToIPFS = async (file, filename) => {
  try {
    const formData = new FormData();
    formData.append('file', file, filename || file.name || 'upload.bin');

    const response = await fetch(`${SERVER_URL}/api/ipfs/upload`, {
      method: 'POST',
      headers: await authHeaders(),
      body: formData
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ipfsHash) {
      return {
        success: false,
        nsfw: data.code === 'NSFW_DETECTED',
        error: data.error || `Upload failed (HTTP ${response.status})`
      };
    }

    return { success: true, ipfsHash: data.ipfsHash };
  } catch (error) {
    console.error('Error uploading to IPFS:', error);
    return { success: false, error: error.message };
  }
};

/** Upload a JSON object to IPFS via the backend. */
export const uploadJsonToIPFS = async (data, filename = 'metadata.json') => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  return uploadFileToIPFS(blob, filename);
};

/** Compress large images before upload (best effort). */
const compressImage = async (file) => {
  if (!file.type || !file.type.startsWith('image/') || file.type === 'image/gif') return file;
  try {
    console.log(`[Upload] Original size: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
    const compressed = await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
    });
    console.log(`[Upload] Compressed size: ${(compressed.size / 1024 / 1024).toFixed(2)} MB`);
    return compressed;
  } catch (error) {
    console.warn('Image compression failed, falling back to original file:', error);
    return file;
  }
};

/**
 * Upload a post image (compressed, NSFW-checked by the backend).
 * Returns { success: true, imageHash } or { success: false, error, nsfw? }.
 */
export const uploadImageToIPFS = async (file) => {
  const toUpload = await compressImage(file);
  const result = await uploadFileToIPFS(toUpload, file.name || 'image');
  return result.success ? { success: true, imageHash: result.ipfsHash } : result;
};

export const uploadMetadataToPinata = async (imageHash, caption = '') => {
  const postMetadata = {
    name: `Socio3 Post - ${Date.now()}`,
    description: caption,
    image: `ipfs://${imageHash}`,
    imageUrl: getIPFSUrl(imageHash),
    caption: caption,
    timestamp: Date.now(),
    app: 'socio3'
  };

  const result = await uploadJsonToIPFS(postMetadata, 'metadata.json');
  if (!result.success) {
    console.error('Error uploading metadata to IPFS:', result.error);
    return { success: false, error: result.error };
  }

  return {
    success: true,
    ipfsHash: result.ipfsHash,
    imageHash,
    metadata: postMetadata
  };
};

/** Upload an image and its post metadata. Returns the metadata hash as ipfsHash. */
export const uploadToPinata = async (file, caption = '') => {
  const image = await uploadImageToIPFS(file);
  if (!image.success) return image;
  return uploadMetadataToPinata(image.imageHash, caption);
};

// Function to fetch metadata from IPFS
export const fetchPostMetadata = async (metadataHash) => {
  if (!metadataHash) return null;

  // SERVER_URL is the backend address
  // Dev:  http://localhost:3001  (set in frontend/.env as VITE_SERVER_URL)
  // Prod: https://your-backend.up.railway.app
  const serverUrl = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

  try {
    const response = await fetch(
      `${serverUrl}/api/ipfs/${encodeURIComponent(metadataHash)}`,
      { signal: AbortSignal.timeout(12000) }
    );

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const metadata = await response.json();

    // Log cache status in development
    if (import.meta.env.DEV) {
      const status = metadata.cached ? 'HIT' : 'MISS';
      console.debug(`[IPFS Cache] ${status} — ${metadataHash.slice(0, 12)}...`);
    }

    return metadata;

  } catch (err) {
    console.warn('[fetchPostMetadata] Backend unavailable, falling back to direct IPFS:', err.message);

    // Graceful degradation — if backend is down, hit IPFS directly
    // Page still works, just without the cache
    try {
      const directResponse = await fetchFromIPFS(metadataHash);
      if (!directResponse.ok) throw new Error(`IPFS returned ${directResponse.status}`);

      const contentType = directResponse.headers.get('content-type') || '';
      if (contentType.startsWith('image/')) {
        return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
      }

      const text = await directResponse.text();
      if (text.trim().startsWith('{')) {
        return { ...JSON.parse(text), isDirectImage: false };
      }

      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };

    } catch (fallbackErr) {
      console.error('[fetchPostMetadata] Direct IPFS also failed:', fallbackErr.message);
      return { isDirectImage: true, imageUrl: getIPFSUrl(metadataHash), caption: '', description: '' };
    }
  }
};

export const getIPFSUrl = (hash, width = null) => {
  // Use Pinata gateway for better reliability
  const gatewayUrl = import.meta.env.VITE_PINATA_GATEWAY_URL;
  const gatewayToken = import.meta.env.VITE_PINATA_GATEWAY_TOKEN;
  
  if (gatewayUrl && gatewayToken) {
    // Ensure the gateway URL has the protocol and add gateway token
    const fullGatewayUrl = gatewayUrl.startsWith('http') ? gatewayUrl : `https://${gatewayUrl}`;
    let url = `${fullGatewayUrl}/ipfs/${hash}?pinataGatewayToken=${gatewayToken}`;
    if (width) {
      url += `&img-width=${width}&img-height=${width}&img-fit=crop&img-quality=80`;
    }
    return url;
  }
  // Fallback to public gateway
  return `https://ipfs.io/ipfs/${hash}`;
};

// Helper function to fetch from IPFS with authentication
export const fetchFromIPFS = async (hash) => {
  const gatewayUrl = import.meta.env.VITE_PINATA_GATEWAY_URL;
  const gatewayToken = import.meta.env.VITE_PINATA_GATEWAY_TOKEN;
  
  if (gatewayUrl && gatewayToken) {
    // Use authenticated Pinata gateway with query parameter
    const fullGatewayUrl = gatewayUrl.startsWith('http') ? gatewayUrl : `https://${gatewayUrl}`;
    const url = `${fullGatewayUrl}/ipfs/${hash}?pinataGatewayToken=${gatewayToken}`;
    
    try {
      const response = await fetch(url);
      if (response.ok) {
        return response;
      }
    } catch (error) {
      console.warn('Pinata gateway failed, falling back to public gateway:', error);
    }
  }
  
  // Fallback to public gateway
  const publicUrl = `https://ipfs.io/ipfs/${hash}`;
  return fetch(publicUrl);
};