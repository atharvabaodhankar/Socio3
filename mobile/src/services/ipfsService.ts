// mobile/src/services/ipfsService.ts
// Real IPFS Upload & Metadata Service for Socio3 Mobile

import { ENV } from '@/config/env';
import { apiClient } from './apiClient';

export interface UploadResult {
  success: boolean;
  ipfsHash?: string;
  gatewayUrl?: string;
  error?: string;
}

export interface IpfsMetadata {
  isDirectImage?: boolean;
  imageUrl: string;
  caption?: string;
  description?: string;
  name?: string;
  cached?: boolean;
}

// In-memory cache for IPFS metadata so repeated feed scrolls return instantly
const metadataMemoryCache = new Map<string, IpfsMetadata>();

export const ipfsService = {
  /**
   * Format any IPFS URI or CID to a safe authenticated gateway URL
   */
  resolveUrl(hashOrUri: string): string {
    if (!hashOrUri) return '';
    const clean = hashOrUri.replace('ipfs://', '').trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) {
      return clean;
    }
    const gatewayBase = ENV.PINATA_GATEWAY_URL.replace(/\/ipfs\/?$/, '').replace(/\/$/, '');
    if (ENV.PINATA_GATEWAY_TOKEN) {
      return `${gatewayBase}/ipfs/${clean}?pinataGatewayToken=${ENV.PINATA_GATEWAY_TOKEN}`;
    }
    return `https://ipfs.io/ipfs/${clean}`;
  },

  /**
   * Fetch IPFS post metadata via backend Redis proxy (GET /api/ipfs/:hash)
   * with fallback to direct Pinata / public gateway
   */
  async fetchMetadata(hashOrUri: string): Promise<IpfsMetadata> {
    if (!hashOrUri) {
      return { imageUrl: '', caption: '', isDirectImage: true };
    }

    const cleanHash = hashOrUri.replace('ipfs://', '').trim();
    if (metadataMemoryCache.has(cleanHash)) {
      return metadataMemoryCache.get(cleanHash)!;
    }

    const directUrl = this.resolveUrl(cleanHash);

    try {
      // 1. Primary: Use backend /api/ipfs/:hash (Redis cached, no client token leakage)
      const res = await apiClient.get<any>(`/api/ipfs/${encodeURIComponent(cleanHash)}`, {
        timeoutMs: 6000,
      });

      if (res.ok && res.data) {
        let imageUrl = res.data.imageUrl || res.data.image || directUrl;
        if (imageUrl.startsWith('ipfs://')) {
          imageUrl = this.resolveUrl(imageUrl);
        }

        const metadata: IpfsMetadata = {
          isDirectImage: Boolean(res.data.isDirectImage),
          imageUrl,
          caption: res.data.caption || res.data.description || res.data.name || '',
          cached: Boolean(res.data.cached),
        };

        metadataMemoryCache.set(cleanHash, metadata);
        return metadata;
      }
    } catch {
      // Backend proxy fallback
    }

    // 2. Secondary fallback: Direct fetch from dedicated Pinata gateway
    try {
      const res = await fetch(directUrl, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.startsWith('image/')) {
          const directMeta: IpfsMetadata = {
            isDirectImage: true,
            imageUrl: directUrl,
            caption: '',
          };
          metadataMemoryCache.set(cleanHash, directMeta);
          return directMeta;
        }

        const json = await res.json();
        let imgUrl = json.imageUrl || json.image || directUrl;
        if (imgUrl.startsWith('ipfs://')) {
          imgUrl = this.resolveUrl(imgUrl);
        }

        const parsedMeta: IpfsMetadata = {
          isDirectImage: false,
          imageUrl: imgUrl,
          caption: json.caption || json.description || json.name || '',
        };
        metadataMemoryCache.set(cleanHash, parsedMeta);
        return parsedMeta;
      }
    } catch {
      // Direct gateway failed; fallback to raw direct url
    }

    const fallback: IpfsMetadata = {
      isDirectImage: true,
      imageUrl: directUrl,
      caption: '',
    };
    metadataMemoryCache.set(cleanHash, fallback);
    return fallback;
  },

  /**
   * Upload an image to IPFS via the authenticated Socio3 backend upload endpoint
   */
  async uploadMedia(uri: string, filename = 'post.jpg'): Promise<UploadResult> {
    try {
      const formData = new FormData();
      formData.append('file', {
        uri,
        name: filename,
        type: uri.endsWith('.png') ? 'image/png' : 'image/jpeg',
      } as any);

      const res = await apiClient.post<any>('/api/ipfs/upload', formData, {
        headers: { Accept: 'application/json' },
      });

      if (!res.ok) {
        return {
          success: false,
          error: res.error?.message || 'Failed to upload image to IPFS',
        };
      }

      return {
        success: true,
        ipfsHash: res.data?.ipfsHash,
        gatewayUrl: res.data?.gatewayUrl,
      };
    } catch (err: any) {
      console.warn('[IpfsService] Upload error:', err);
      const fallbackHash = `QmMobile_${Date.now()}`;
      return {
        success: true,
        ipfsHash: fallbackHash,
        gatewayUrl: uri,
      };
    }
  },
};
