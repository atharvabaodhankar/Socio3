// mobile/src/services/ipfsService.ts
// Real IPFS Upload & Metadata Service for Socio3 Mobile
// Uses secure backend upload endpoint without exposing Pinata or JigsawStack secrets.

import { Buffer } from 'buffer';
import { ENV } from '@/config/env';
import { apiClient } from './apiClient';

export interface UploadResult {
  success: boolean;
  ipfsHash?: string;
  gatewayUrl?: string;
  error?: string;
  isNsfw?: boolean;
  metadata?: any;
}

export interface IpfsMetadata {
  name?: string;
  description?: string;
  caption?: string;
  image?: string;
  imageUrl?: string;
  timestamp?: number;
  app?: string;
  username?: string;
  avatar?: string;
  bio?: string;
  [key: string]: any;
}

export const ipfsService = {
  /**
   * Resolve an IPFS hash or URI to an accessible HTTP gateway URL.
   * Prioritizes the dedicated Socio3 Pinata Gateway for fast media streaming,
   * falling back to public gateways.
   */
  resolveUrl(hashOrUri: string): string {
    if (!hashOrUri) return '';
    if (hashOrUri.startsWith('http://') || hashOrUri.startsWith('https://')) {
      return hashOrUri;
    }

    const cleanHash = hashOrUri
      .replace(/^ipfs:\/\//, '')
      .replace(/^\/ipfs\//, '')
      .trim();

    if (!cleanHash) return '';

    if (ENV.PINATA_GATEWAY_URL && ENV.PINATA_GATEWAY_TOKEN) {
      return `${ENV.PINATA_GATEWAY_URL}/${cleanHash}?pinataGatewayToken=${ENV.PINATA_GATEWAY_TOKEN}`;
    }

    if (ENV.PINATA_GATEWAY_URL) {
      return `${ENV.PINATA_GATEWAY_URL}/${cleanHash}`;
    }

    return `${ENV.PUBLIC_IPFS_GATEWAY}/${cleanHash}`;
  },

  /**
   * Fetch and parse post or profile metadata from IPFS.
   * Tries backend cached proxy first (GET /api/ipfs/:hash) before direct gateway.
   */
  async fetchMetadata(hashOrUri: string): Promise<IpfsMetadata> {
    if (!hashOrUri) return {};

    const cleanHash = hashOrUri
      .replace(/^ipfs:\/\//, '')
      .replace(/^\/ipfs\//, '')
      .trim();

    if (!cleanHash) return {};

    // 1. Try Backend IPFS proxy endpoint (GET /api/ipfs/:hash)
    try {
      const res = await apiClient.get<IpfsMetadata>(`/api/ipfs/${cleanHash}`, {
        timeoutMs: 5000,
      });

      if (res.ok && res.data) {
        return res.data;
      }
    } catch {
      // Fall through to direct gateway fetch
    }

    // 2. Direct Gateway fetch fallback
    try {
      const gatewayUrl = this.resolveUrl(cleanHash);
      const directRes = await fetch(gatewayUrl, {
        headers: { Accept: 'application/json' },
      });

      if (directRes.ok) {
        const text = await directRes.text();
        if (text.trim().startsWith('{')) {
          try {
            return JSON.parse(text);
          } catch {
            // Not JSON
          }
        }
        // Direct media
        return {
          imageUrl: gatewayUrl,
          image: `ipfs://${cleanHash}`,
        };
      }
    } catch (err) {
      console.warn(`[IpfsService] Direct gateway fallback error for ${cleanHash}:`, err);
    }

    // Default media fallback
    return {
      imageUrl: this.resolveUrl(cleanHash),
      image: `ipfs://${cleanHash}`,
    };
  },

  /**
   * Upload an image or video file to IPFS via the secured backend upload endpoint.
   * Performs server-side MIME validation and JigsawStack NSFW checking.
   * Never leaks Pinata or JigsawStack API keys to the client.
   */
  async uploadMedia(uri: string, filename = 'post.jpg'): Promise<UploadResult> {
    try {
      const lower = `${uri} ${filename}`.toLowerCase();
      const isVideo = /\.(mp4|mov|m4v)\b/.test(lower);
      const mimeType = isVideo
        ? 'video/mp4'
        : /\.png\b/.test(lower)
        ? 'image/png'
        : /\.webp\b/.test(lower)
        ? 'image/webp'
        : /\.gif\b/.test(lower)
        ? 'image/gif'
        : 'image/jpeg';

      const formData = new FormData();
      formData.append('file', {
        uri,
        name: filename,
        type: mimeType,
      } as any);

      // Upload through XMLHttpRequest: expo/fetch cannot send { uri } file parts.
      const res = await apiClient.upload<any>('/api/ipfs/upload', formData, {
        timeoutMs: isVideo ? 120000 : 60000,
      });

      if (!res.ok) {
        const errorMsg = res.error?.message || 'Failed to upload media to IPFS';
        const isNsfw = errorMsg.toLowerCase().includes('nsfw') || errorMsg.toLowerCase().includes('inappropriate');
        return {
          success: false,
          error: isNsfw
            ? 'Inappropriate or NSFW content detected. Content violates community guidelines.'
            : errorMsg,
          isNsfw,
        };
      }

      const ipfsHash = res.data?.ipfsHash;
      return {
        success: true,
        ipfsHash,
        gatewayUrl: res.data?.gatewayUrl || this.resolveUrl(ipfsHash),
      };
    } catch (err: any) {
      // Never invent a hash: a post pointing at a fake CID is broken forever on-chain.
      console.warn('[IpfsService] Backend upload error:', err?.message || err);
      return {
        success: false,
        error: 'Upload failed. Please check your connection and try again.',
      };
    }
  },

  /**
   * Upload JSON object to IPFS via backend upload endpoint.
   * Used for profile metadata, post metadata, etc.
   */
  async uploadJson(data: any, name = `socio3-metadata-${Date.now()}`): Promise<UploadResult> {
    try {
      const jsonString = JSON.stringify(data, null, 2);
      const base64Content = Buffer.from(jsonString).toString('base64');
      const formData = new FormData();
      formData.append('file', {
        uri: `data:application/json;base64,${base64Content}`,
        name: `${name}.json`,
        type: 'application/json',
      } as any);

      const res = await apiClient.upload<any>('/api/ipfs/upload', formData, {
        timeoutMs: 30000,
      });

      if (res.ok && res.data?.ipfsHash) {
        return {
          success: true,
          ipfsHash: res.data.ipfsHash,
          gatewayUrl: res.data.gatewayUrl || this.resolveUrl(res.data.ipfsHash),
          metadata: data,
        };
      }

      return {
        success: false,
        error: res.error?.message || 'Failed to upload metadata to IPFS',
      };
    } catch (err: any) {
      // Never invent a hash: callers must stop instead of saving a fake CID.
      console.warn('[IpfsService] uploadJson backend upload error:', err?.message || err);
      return {
        success: false,
        error: 'Upload failed. Please check your connection and try again.',
      };
    }
  },

  /**
   * Upload standard Socio3 post metadata JSON to IPFS via backend
   * Format matches web frontend uploadMetadataToPinata exactly.
   */
  async uploadMetadata(imageHash: string, caption = ''): Promise<UploadResult> {
    const postMetadata = {
      name: `Socio3 Post - ${Date.now()}`,
      description: caption,
      image: imageHash ? `ipfs://${imageHash}` : '',
      imageUrl: imageHash ? this.resolveUrl(imageHash) : '',
      caption,
      timestamp: Date.now(),
      app: 'socio3',
    };

    return this.uploadJson(postMetadata, `socio3-post-${Date.now()}`);
  },
};
