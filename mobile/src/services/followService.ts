// mobile/src/services/followService.ts
// Real Follow & Unfollow Interaction Service for Socio3 Mobile
// Integrates SocialContract (Polygon Amoy), Pimlico Smart Account, and The Graph Subgraph.

import { CONTRACT_ADDRESSES, SOCIAL_CONTRACT_ABI } from '@/constants/contracts';
import { publicClient } from './blockchain/amoy';
import { querySubgraph } from './graph/client';

export interface FollowOperationResult {
  success: boolean;
  txHash?: string;
  noOp?: boolean;
  error?: string;
}

// In-flight operation lock to prevent rapid duplicate follow clicks
const inFlightFollows = new Set<string>();

export const followService = {
  /**
   * Check if followerAddress follows followedAddress on-chain and via The Graph.
   */
  async isFollowing(followerAddress: string, followedAddress: string): Promise<boolean> {
    if (!followerAddress || !followedAddress) return false;
    if (followerAddress.toLowerCase() === followedAddress.toLowerCase()) return false;

    // 1. Check directly on-chain via SocialContract (Source of Truth)
    try {
      const onChainFollowed = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'isFollowing',
        args: [
          followerAddress.toLowerCase() as `0x${string}`,
          followedAddress.toLowerCase() as `0x${string}`,
        ],
      });

      if (typeof onChainFollowed === 'boolean') {
        return onChainFollowed;
      }
    } catch (contractErr) {
      console.warn('[FollowService] On-chain isFollowing query notice:', contractErr);
    }

    // 2. Reconcile with The Graph Subgraph
    try {
      const followId = `${followerAddress.toLowerCase()}-${followedAddress.toLowerCase()}`;
      const query = `
        query CheckFollow($id: ID!) {
          follow(id: $id) {
            id
          }
        }
      `;
      const data = await querySubgraph<{ follow: { id: string } | null }>(query, { id: followId });
      return Boolean(data?.follow?.id);
    } catch (graphErr) {
      console.warn('[FollowService] Subgraph checkFollow notice:', graphErr);
      return false;
    }
  },

  /**
   * Get follower count for a user from SocialContract and The Graph.
   */
  async getFollowerCount(userAddress: string): Promise<number> {
    if (!userAddress) return 0;

    // 1. Try on-chain contract
    try {
      const count = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'followerCount',
        args: [userAddress.toLowerCase() as `0x${string}`],
      });
      return Number(count);
    } catch (contractErr) {
      console.warn('[FollowService] getFollowerCount on-chain notice:', contractErr);
    }

    // 2. Fall back to The Graph
    try {
      const query = `
        query GetFollowerCount($id: ID!) {
          user(id: $id) {
            followerCount
          }
        }
      `;
      const data = await querySubgraph<{ user: { followerCount: string } | null }>(query, {
        id: userAddress.toLowerCase(),
      });
      return data?.user?.followerCount ? parseInt(data.user.followerCount, 10) : 0;
    } catch {
      return 0;
    }
  },

  /**
   * Get following count for a user from SocialContract and The Graph.
   */
  async getFollowingCount(userAddress: string): Promise<number> {
    if (!userAddress) return 0;

    // 1. Try on-chain contract
    try {
      const count = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'followingCount',
        args: [userAddress.toLowerCase() as `0x${string}`],
      });
      return Number(count);
    } catch (contractErr) {
      console.warn('[FollowService] getFollowingCount on-chain notice:', contractErr);
    }

    // 2. Fall back to The Graph
    try {
      const query = `
        query GetFollowingCount($id: ID!) {
          user(id: $id) {
            followingCount
          }
        }
      `;
      const data = await querySubgraph<{ user: { followingCount: string } | null }>(query, {
        id: userAddress.toLowerCase(),
      });
      return data?.user?.followingCount ? parseInt(data.user.followingCount, 10) : 0;
    } catch {
      return 0;
    }
  },

  /**
   * Retrieve list of addresses followed by this user from The Graph.
   */
  async getFollowingList(followerAddress: string, limit = 1000): Promise<string[]> {
    if (!followerAddress) return [];
    try {
      const query = `
        query GetFollowingList($follower: String!, $first: Int!) {
          follows(where: { follower: $follower }, first: $first) {
            followed {
              id
            }
          }
        }
      `;
      const data = await querySubgraph<{ follows: Array<{ followed: { id: string } }> }>(query, {
        follower: followerAddress.toLowerCase(),
        first: limit,
      });

      return (data?.follows || []).map((f) => f.followed.id.toLowerCase());
    } catch (err) {
      console.warn('[FollowService] getFollowingList error:', err);
      return [];
    }
  },

  /**
   * Follow a user gaslessly via Pimlico Smart Account on SocialContract.
   * Protects against duplicate follow transactions and handles self-follow restrictions.
   */
  async followUser(
    smartAccountClient: any,
    targetAddress: string
  ): Promise<FollowOperationResult> {
    if (!smartAccountClient?.account?.address) {
      return { success: false, error: 'Smart account is not connected.' };
    }

    const currentAddress = smartAccountClient.account.address.toLowerCase();
    const cleanTarget = targetAddress.toLowerCase();

    if (currentAddress === cleanTarget) {
      return { success: false, error: 'You cannot follow yourself.' };
    }

    const lockKey = `follow-${cleanTarget}`;
    if (inFlightFollows.has(lockKey)) {
      console.log(`[FollowService] Follow already in flight for ${cleanTarget}, skipping.`);
      return { success: true, noOp: true };
    }

    inFlightFollows.add(lockKey);

    try {
      // 1. Check whether already following on-chain to prevent contract revert
      const alreadyFollowing = await this.isFollowing(currentAddress, cleanTarget);
      if (alreadyFollowing) {
        console.log(`[FollowService] Already following ${cleanTarget} on-chain; treating as no-op.`);
        return { success: true, noOp: true };
      }

      // 2. Submit gasless UserOperation on SocialContract
      console.log(`[FollowService] Dispatched gasless SocialContract.followUser for ${cleanTarget}...`);
      const hash = await smartAccountClient.writeContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'followUser',
        args: [cleanTarget as `0x${string}`],
      });

      console.log(`[FollowService] Follow UserOp submitted: ${hash}. Waiting for on-chain receipt...`);
      await publicClient.waitForTransactionReceipt({
        hash: hash as `0x${string}`,
        timeout: 60_000,
      });

      return { success: true, txHash: hash };
    } catch (err: any) {
      console.error(`[FollowService] followUser failed for ${cleanTarget}:`, err);
      return {
        success: false,
        error: err?.message || 'Failed to follow user on-chain.',
      };
    } finally {
      inFlightFollows.delete(lockKey);
    }
  },

  /**
   * Unfollow a user gaslessly via Pimlico Smart Account on SocialContract.
   * Protects against duplicate unfollow transactions.
   */
  async unfollowUser(
    smartAccountClient: any,
    targetAddress: string
  ): Promise<FollowOperationResult> {
    if (!smartAccountClient?.account?.address) {
      return { success: false, error: 'Smart account is not connected.' };
    }

    const currentAddress = smartAccountClient.account.address.toLowerCase();
    const cleanTarget = targetAddress.toLowerCase();

    const lockKey = `unfollow-${cleanTarget}`;
    if (inFlightFollows.has(lockKey)) {
      console.log(`[FollowService] Unfollow already in flight for ${cleanTarget}, skipping.`);
      return { success: true, noOp: true };
    }

    inFlightFollows.add(lockKey);

    try {
      // 1. Check whether currently following on-chain
      const currentlyFollowing = await this.isFollowing(currentAddress, cleanTarget);
      if (!currentlyFollowing) {
        console.log(`[FollowService] Not currently following ${cleanTarget} on-chain; treating as no-op.`);
        return { success: true, noOp: true };
      }

      // 2. Submit gasless UserOperation on SocialContract
      console.log(`[FollowService] Dispatched gasless SocialContract.unfollowUser for ${cleanTarget}...`);
      const hash = await smartAccountClient.writeContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'unfollowUser',
        args: [cleanTarget as `0x${string}`],
      });

      console.log(`[FollowService] Unfollow UserOp submitted: ${hash}. Waiting for on-chain receipt...`);
      await publicClient.waitForTransactionReceipt({
        hash: hash as `0x${string}`,
        timeout: 60_000,
      });

      return { success: true, txHash: hash };
    } catch (err: any) {
      console.error(`[FollowService] unfollowUser failed for ${cleanTarget}:`, err);
      return {
        success: false,
        error: err?.message || 'Failed to unfollow user on-chain.',
      };
    } finally {
      inFlightFollows.delete(lockKey);
    }
  },
};

