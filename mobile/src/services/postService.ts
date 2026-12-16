// mobile/src/services/postService.ts
// Real Post Creation & On-Chain PostContract Service for Socio3 Mobile

import { CONTRACT_ADDRESSES, POST_CONTRACT_ABI } from '@/constants/contracts';
import { publicClient } from './blockchain/amoy';
import { ipfsService, UploadResult } from './ipfsService';
import { aiService } from './aiService';

export interface CreatePostParams {
  mediaUri?: string | null;
  caption: string;
  smartAccountClient: any;
  onProgress?: (step: string, percent: number) => void;
}

export interface CreatePostResult {
  success: boolean;
  txHash?: string;
  ipfsHash?: string;
  postId?: string;
  error?: string;
}

export const postService = {
  /**
   * Create a new post:
   * 1. Uploads media to IPFS via backend (with server-side NSFW moderation check)
   * 2. Uploads metadata JSON to IPFS matching Socio3 standards
   * 3. Executes gasless PostContract.createPost(metadataIpfsHash) via Pimlico Smart Account
   * 4. Waits for on-chain transaction receipt on Polygon Amoy
   * 5. Triggers non-blocking background AI enrichment (POST /api/ai/enrich-post)
   */
  async createPost({
    mediaUri,
    caption,
    smartAccountClient,
    onProgress,
  }: CreatePostParams): Promise<CreatePostResult> {
    if (!smartAccountClient) {
      return { success: false, error: 'Smart account is not connected. Please log in.' };
    }

    try {
      let imageHash = '';

      // Step 1: Upload media to IPFS & run NSFW moderation
      if (mediaUri) {
        onProgress?.('Uploading media & validating safety...', 25);
        const filename = mediaUri.split('/').pop() || 'post.jpg';
        const mediaUpload: UploadResult = await ipfsService.uploadMedia(mediaUri, filename);

        if (!mediaUpload.success) {
          return {
            success: false,
            error: mediaUpload.error || 'Media upload failed.',
          };
        }

        imageHash = mediaUpload.ipfsHash || '';
      }

      // Step 2: Prepare & upload standard Socio3 metadata JSON to IPFS
      onProgress?.('Pinning metadata to IPFS...', 55);
      const metadataUpload = await ipfsService.uploadMetadata(imageHash, caption);

      if (!metadataUpload.success || !metadataUpload.ipfsHash) {
        return {
          success: false,
          error: metadataUpload.error || 'Failed to pin metadata to IPFS.',
        };
      }

      const metadataIpfsHash = metadataUpload.ipfsHash;

      // Step 3: Gasless on-chain execution on PostContract (Polygon Amoy)
      onProgress?.('Publishing gaslessly to Polygon Amoy...', 75);
      console.log('[PostService] Calling PostContract.createPost with metadata CID:', metadataIpfsHash);

      const txHash = await smartAccountClient.writeContract({
        address: CONTRACT_ADDRESSES.POST_CONTRACT,
        abi: POST_CONTRACT_ABI,
        functionName: 'createPost',
        args: [metadataIpfsHash],
      });

      console.log('[PostService] UserOp submitted, txHash:', txHash);
      onProgress?.('Confirming transaction on-chain...', 90);

      // Wait for on-chain receipt
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: txHash,
        timeout: 90_000,
      });

      if (receipt.status !== 'success') {
        return { success: false, error: 'Transaction reverted on-chain.', txHash };
      }

      // Step 4: Retrieve new post ID
      let postId: string | undefined;
      try {
        const count = await this.getPostCount();
        postId = String(count);
      } catch (countErr) {
        console.warn('[PostService] Could not read postCount:', countErr);
      }

      // Step 5: Non-blocking background AI enrichment
      onProgress?.('Finalizing and indexing post...', 98);
      if (postId) {
        const authorAddress = smartAccountClient.account?.address;
        aiService
          .enrichPost(postId, caption, imageHash || undefined, authorAddress)
          .catch((enrichErr) => console.warn('[PostService] AI enrichment notice:', enrichErr));
      }

      onProgress?.('Complete!', 100);
      return {
        success: true,
        txHash,
        ipfsHash: metadataIpfsHash,
        postId,
      };
    } catch (err: any) {
      console.error('[PostService] createPost error:', err);
      return {
        success: false,
        error: err?.message || 'Failed to publish post on-chain.',
      };
    }
  },

  /**
   * Fetch current total post count from PostContract
   */
  async getPostCount(): Promise<number> {
    try {
      const count = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.POST_CONTRACT,
        abi: POST_CONTRACT_ABI,
        functionName: 'postCount',
      });
      return Number(count);
    } catch (err) {
      console.warn('[PostService] getPostCount error:', err);
      return 0;
    }
  },

  /**
   * Fetch single post data from PostContract
   */
  async getPost(postId: number) {
    return publicClient.readContract({
      address: CONTRACT_ADDRESSES.POST_CONTRACT,
      abi: POST_CONTRACT_ABI,
      functionName: 'getPost',
      args: [BigInt(postId)],
    });
  },
};

