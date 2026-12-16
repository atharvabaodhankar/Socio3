// mobile/src/services/likeService.ts
// Real Like & Unlike Interaction Service for Socio3 Mobile
// Integrates SocialContract (Polygon Amoy), Pimlico Smart Account, Firestore, and Backend Analytics.

import { CONTRACT_ADDRESSES, SOCIAL_CONTRACT_ABI } from '@/constants/contracts';
import { publicClient } from './blockchain/amoy';
import { firestoreService, FirestoreLikedPostData } from './firestoreService';
import { apiClient } from './apiClient';
import { querySubgraph } from './graph/client';

export interface LikePostParams {
  postId: string;
  userAddress: string;
  smartAccountClient?: any;
  postAuthor?: string;
  postData?: FirestoreLikedPostData;
}

export interface UnlikePostParams {
  postId: string;
  userAddress: string;
  smartAccountClient?: any;
}

export interface LikeOperationResult {
  success: boolean;
  txHash?: string;
  noOp?: boolean;
  error?: string;
}

// In-flight operation lock to prevent rapid concurrent clicks
const inFlightLikes = new Set<string>();

export const likeService = {
  /**
   * Check if a specific user has liked a given post on-chain or in Firestore.
   */
  async hasLiked(postId: string, userAddress: string): Promise<boolean> {
    if (!postId || !userAddress) return false;

    // 1. Check directly on-chain via SocialContract (Source of Truth)
    try {
      const onChainLiked = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'hasLiked',
        args: [BigInt(postId), userAddress as `0x${string}`],
      });

      if (typeof onChainLiked === 'boolean') {
        return onChainLiked;
      }
    } catch (contractErr) {
      console.warn('[LikeService] On-chain hasLiked query notice:', contractErr);
    }

    // 2. Fall back to Firestore
    try {
      return await firestoreService.isPostLiked(userAddress, postId);
    } catch {
      return false;
    }
  },

  /**
   * Read the total like count for a post from SocialContract
   */
  async getLikesCount(postId: string): Promise<number> {
    if (!postId) return 0;

    try {
      const count = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'likesCount',
        args: [BigInt(postId)],
      });
      return Number(count);
    } catch (err) {
      console.warn('[LikeService] getLikesCount error:', err);
      // Fallback to Firestore
      return firestoreService.getPostLikeCount(postId);
    }
  },

  /**
   * Retrieve all post IDs liked by the user across Firestore and The Graph.
   * Used on feed/profile load to ensure the current user sees correct liked states.
   */
  async getUserLikedPostIds(userAddress: string): Promise<Set<string>> {
    const combinedSet = new Set<string>();
    if (!userAddress) return combinedSet;

    // 1. Fetch from Firestore
    try {
      const firestoreSet = await firestoreService.getUserLikedPostIds(userAddress);
      firestoreSet.forEach((id) => combinedSet.add(id));
    } catch (fsErr) {
      console.warn('[LikeService] Firestore getUserLikedPostIds notice:', fsErr);
    }

    // 2. Fetch from The Graph Subgraph
    try {
      const query = `
        query GetUserLikes($liker: Bytes!) {
          likes(where: { liker: $liker }, first: 100) {
            post {
              id
            }
          }
        }
      `;
      const graphData = await querySubgraph<{ likes: Array<{ post: { id: string } }> }>(query, {
        liker: userAddress.toLowerCase(),
      });

      if (graphData?.likes) {
        graphData.likes.forEach((l: { post?: { id: string } }) => {
          if (l.post?.id) combinedSet.add(l.post.id);
        });
      }
    } catch (graphErr) {
      console.warn('[LikeService] Subgraph getUserLikes notice:', graphErr);
    }

    return combinedSet;
  },

  /**
   * Like a post:
   * - Protects against rapid duplicate clicks (in-flight lock)
   * - Treats repeated likes as a no-op if already liked on-chain
   * - Gaslessly dispatches SocialContract.likePost via Pimlico Smart Account
   * - Writes Firestore record for web cross-platform consistency
   * - Emits interaction telemetry to backend (POST /api/feed/interaction)
   */
  async likePost({
    postId,
    userAddress,
    smartAccountClient,
    postAuthor = '',
    postData = {},
  }: LikePostParams): Promise<LikeOperationResult> {
    const lockKey = `like-${postId}`;
    if (inFlightLikes.has(lockKey)) {
      console.log(`[LikeService] Like operation already in flight for post #${postId}, skipping.`);
      return { success: true, noOp: true };
    }

    inFlightLikes.add(lockKey);

    try {
      // 1. Check whether post is already liked on-chain to prevent contract revert
      const alreadyLiked = await this.hasLiked(postId, userAddress);
      if (alreadyLiked) {
        console.log(`[LikeService] Post #${postId} is already liked on-chain; treating as no-op.`);
        return { success: true, noOp: true };
      }

      // 2. Gasless transaction via Pimlico Smart Account
      let txHash = '';
      if (smartAccountClient) {
        console.log(`[LikeService] Dispatched gasless SocialContract.likePost for post #${postId}...`);
        txHash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'likePost',
          args: [BigInt(postId)],
        });

        console.log(`[LikeService] Like UserOp submitted: ${txHash}. Waiting for on-chain receipt...`);
        await publicClient.waitForTransactionReceipt({
          hash: txHash as `0x${string}`,
          timeout: 60_000,
        });
      }

      // 3. Write Firestore record in parallel/background for web consistency
      firestoreService
        .addLikedPost(userAddress, postId, postAuthor, postData)
        .catch((fsErr) => console.warn('[LikeService] Firestore addLikedPost notice:', fsErr));

      // 4. Log interaction telemetry to backend
      apiClient
        .post('/api/feed/interaction', {
          userAddress: userAddress.toLowerCase(),
          postId: String(postId),
          interactionType: 'like',
        })
        .catch((telemetryErr) => console.warn('[LikeService] Telemetry notice:', telemetryErr));

      return { success: true, txHash };
    } catch (err: any) {
      console.error(`[LikeService] likePost failed for #${postId}:`, err);
      return {
        success: false,
        error: err?.message || 'Failed to like post on-chain.',
      };
    } finally {
      inFlightLikes.delete(lockKey);
    }
  },

  /**
   * Unlike a post:
   * - Protects against rapid duplicate clicks (in-flight lock)
   * - Treats repeated unlikes as a no-op if not liked on-chain
   * - Gaslessly dispatches SocialContract.unlikePost via Pimlico Smart Account
   * - Removes Firestore record
   */
  async unlikePost({
    postId,
    userAddress,
    smartAccountClient,
  }: UnlikePostParams): Promise<LikeOperationResult> {
    const lockKey = `unlike-${postId}`;
    if (inFlightLikes.has(lockKey)) {
      console.log(`[LikeService] Unlike operation already in flight for post #${postId}, skipping.`);
      return { success: true, noOp: true };
    }

    inFlightLikes.add(lockKey);

    try {
      // 1. Check whether post is currently liked on-chain to prevent revert
      const currentlyLiked = await this.hasLiked(postId, userAddress);
      if (!currentlyLiked) {
        console.log(`[LikeService] Post #${postId} is not currently liked on-chain; treating as no-op.`);
        return { success: true, noOp: true };
      }

      // 2. Gasless transaction via Pimlico Smart Account
      let txHash = '';
      if (smartAccountClient) {
        console.log(`[LikeService] Dispatched gasless SocialContract.unlikePost for post #${postId}...`);
        txHash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'unlikePost',
          args: [BigInt(postId)],
        });

        console.log(`[LikeService] Unlike UserOp submitted: ${txHash}. Waiting for on-chain receipt...`);
        await publicClient.waitForTransactionReceipt({
          hash: txHash as `0x${string}`,
          timeout: 60_000,
        });
      }

      // 3. Remove Firestore record
      firestoreService
        .deleteLikedPost(userAddress, postId)
        .catch((fsErr) => console.warn('[LikeService] Firestore deleteLikedPost notice:', fsErr));

      return { success: true, txHash };
    } catch (err: any) {
      console.error(`[LikeService] unlikePost failed for #${postId}:`, err);
      return {
        success: false,
        error: err?.message || 'Failed to unlike post on-chain.',
      };
    } finally {
      inFlightLikes.delete(lockKey);
    }
  },
};
