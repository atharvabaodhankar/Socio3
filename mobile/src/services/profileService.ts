// mobile/src/services/profileService.ts
// Real Profile & Social Contract Service for Socio3 Polygon Amoy

import { UserProfile } from '@/types/user';
import { CONTRACT_ADDRESSES, PROFILE_CONTRACT_ABI, SOCIAL_CONTRACT_ABI } from '@/constants/contracts';
import { publicClient } from './blockchain/amoy';
import { ipfsService } from './ipfsService';
import { theGraphService } from './theGraphService';

export interface SaveProfileParams {
  username: string;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  coverImage?: string;
}

export interface SaveProfileResult {
  success: boolean;
  transactionHash?: string;
  ipfsHash?: string;
  error?: string;
}

export const profileService = {
  /**
   * Check if a username is available on Polygon Amoy
   */
  async isUsernameAvailable(username: string): Promise<boolean> {
    const clean = username.trim().replace(/^@/, '');
    if (clean.length < 3 || clean.length > 20) return false;

    try {
      const isAvailable = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
        abi: PROFILE_CONTRACT_ABI,
        functionName: 'isUsernameAvailable',
        args: [clean],
      });
      return Boolean(isAvailable);
    } catch (err) {
      console.warn('[ProfileService] isUsernameAvailable error:', err);
      return false;
    }
  },

  /**
   * Check if an address has already initialized a profile on Polygon Amoy
   */
  async hasProfile(userAddress: string): Promise<boolean> {
    if (!userAddress) return false;
    try {
      const has = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
        abi: PROFILE_CONTRACT_ABI,
        functionName: 'hasProfile',
        args: [userAddress.toLowerCase() as `0x${string}`],
      });
      return Boolean(has);
    } catch (err) {
      console.warn('[ProfileService] hasProfile error:', err);
      return false;
    }
  },

  /**
   * Fetch complete profile from The Graph + on-chain ProfileContract + IPFS metadata
   */
  async getUserProfile(addressOrUsername: string): Promise<UserProfile> {
    let cleanTarget = addressOrUsername.trim().toLowerCase();
    let targetAddress = cleanTarget;

    // If query is a username (e.g. '@atharva' or 'atharva'), resolve address from contract
    if (!cleanTarget.startsWith('0x')) {
      const uname = cleanTarget.replace(/^@/, '');
      try {
        const resolvedAddr = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'getUserByUsername',
          args: [uname],
        });
        if (resolvedAddr && resolvedAddr !== '0x0000000000000000000000000000000000000000') {
          targetAddress = resolvedAddr.toLowerCase();
        }
      } catch (err) {
        console.warn(`[ProfileService] getUserByUsername(${uname}) error:`, err);
      }
    }

    // 1. Fetch graph profile (instant)
    const graphProfile = await theGraphService.getUserProfile(targetAddress);

    // 2. Query on-chain contract state for authoritative username & IPFS hash
    let onChainUsername = '';
    let onChainIpfsHash = '';
    let exists = false;

    try {
      const [profileData, contractUsername] = await Promise.all([
        publicClient.readContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'getProfile',
          args: [targetAddress as `0x${string}`],
        }),
        publicClient.readContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'getUsername',
          args: [targetAddress as `0x${string}`],
        }),
      ]);

      if (profileData) {
        onChainIpfsHash = profileData[0] || '';
        exists = Boolean(profileData[2]);
      }
      onChainUsername = contractUsername || '';
    } catch (err) {
      console.warn('[ProfileService] on-chain getProfile error:', err);
    }

    // 3. Resolve rich metadata (bio, displayName, avatar) from IPFS
    const ipfsHash = onChainIpfsHash || graphProfile?.avatarUrl ? '' : '';
    let bio = graphProfile?.bio || 'Decentralized Social Creator on Polygon Amoy';
    let displayName = onChainUsername || graphProfile?.displayName || `${targetAddress.slice(0, 6)}...${targetAddress.slice(-4)}`;
    let avatarUrl = graphProfile?.avatarUrl || `https://effigy.im/a/${targetAddress}.png`;

    if (onChainIpfsHash) {
      try {
        const meta = await ipfsService.fetchMetadata(onChainIpfsHash);
        if (meta) {
          if (meta.caption || (meta as any).bio) bio = (meta as any).bio || meta.caption || bio;
          if ((meta as any).displayName) displayName = (meta as any).displayName;
          if (meta.imageUrl) avatarUrl = meta.imageUrl;
          if ((meta as any).profileImage) avatarUrl = ipfsService.resolveUrl((meta as any).profileImage);
        }
      } catch {
        // Fallback to basic details
      }
    }

    // 4. Query social follower counts from SocialContract
    let followerCount = graphProfile?.followersCount || 0;
    let followingCount = graphProfile?.followingCount || 0;
    try {
      const [fCount, fgCount] = await Promise.all([
        publicClient.readContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'followerCount',
          args: [targetAddress as `0x${string}`],
        }),
        publicClient.readContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'followingCount',
          args: [targetAddress as `0x${string}`],
        }),
      ]);
      followerCount = Number(fCount || followerCount);
      followingCount = Number(fgCount || followingCount);
    } catch {
      // Use Graph count
    }

    const finalUsername = onChainUsername || graphProfile?.username?.replace(/^@/, '') || '';

    return {
      address: targetAddress,
      username: finalUsername ? `@${finalUsername}` : `@${targetAddress.slice(0, 6)}...${targetAddress.slice(-4)}`,
      displayName,
      bio,
      avatarUrl,
      followersCount: followerCount,
      followingCount: followingCount,
      totalTipsReceived: graphProfile?.totalTipsReceived || 0,
      exists,
    };
  },

  /**
   * Save user profile gaslessly via Smart Account on Polygon Amoy
   */
  async saveUserProfile(
    smartAccountClient: any,
    profileData: SaveProfileParams,
    isNewProfile = false
  ): Promise<SaveProfileResult> {
    if (!smartAccountClient || !smartAccountClient.account) {
      return { success: false, error: 'Smart account is not ready or not authenticated' };
    }

    const userAddress = smartAccountClient.account.address as `0x${string}`;
    const cleanUsername = profileData.username.trim().replace(/^@/, '');

    if (!cleanUsername || cleanUsername.length < 3 || cleanUsername.length > 20) {
      return { success: false, error: 'Username must be between 3 and 20 characters' };
    }

    try {
      // Step 1: Upload rich metadata JSON to IPFS via Pinata pinJSONToIPFS
      const metadataPayload = {
        name: `Socio3 Profile - ${cleanUsername}`,
        username: cleanUsername,
        displayName: profileData.displayName || cleanUsername,
        bio: profileData.bio || '',
        profileImage: profileData.avatarUrl || '',
        coverImage: profileData.coverImage || '',
        userAddress: userAddress.toLowerCase(),
        timestamp: Date.now(),
        app: 'socio3',
      };

      const ipfsResult = await ipfsService.uploadJson(metadataPayload, `socio3-profile-${cleanUsername}`);
      if (!ipfsResult.success || !ipfsResult.ipfsHash) {
        return { success: false, error: ipfsResult.error || 'Failed to upload profile data to IPFS' };
      }

      const ipfsHash = ipfsResult.ipfsHash;

      // Step 2: Check whether on-chain profile exists
      let alreadyHas = false;
      try {
        alreadyHas = await this.hasProfile(userAddress);
      } catch {
        alreadyHas = !isNewProfile;
      }

      let txHash = '';

      if (!alreadyHas) {
        // Step 3A: Create profile on-chain (createProfile)
        console.log('[ProfileService] Gasless Profile Creation via Smart Account...');
        txHash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'createProfile',
          args: [ipfsHash, cleanUsername],
        });
      } else {
        // Step 3B: Update profile on-chain (updateProfile)
        console.log('[ProfileService] Gasless Profile Update via Smart Account...');
        txHash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'updateProfile',
          args: [ipfsHash],
        });

        // Step 3C: If username changed, update on-chain username
        try {
          const currentUsername = await publicClient.readContract({
            address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
            abi: PROFILE_CONTRACT_ABI,
            functionName: 'getUsername',
            args: [userAddress],
          });

          if (currentUsername !== cleanUsername) {
            console.log('[ProfileService] Updating on-chain username...');
            const utxHash = await smartAccountClient.writeContract({
              address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
              abi: PROFILE_CONTRACT_ABI,
              functionName: 'updateUsername',
              args: [cleanUsername],
            });
            await publicClient.waitForTransactionReceipt({ hash: utxHash, timeout: 60_000 });
          }
        } catch (uErr) {
          console.warn('[ProfileService] Username update notice:', uErr);
        }
      }

      // Step 4: Wait for on-chain inclusion
      await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}`, timeout: 60_000 });

      return {
        success: true,
        transactionHash: txHash,
        ipfsHash,
      };
    } catch (err: any) {
      console.error('[ProfileService] saveUserProfile failure:', err);
      return {
        success: false,
        error: err?.message || 'Transaction failed on Polygon Amoy',
      };
    }
  },

  /**
   * Check if currentUser follows targetUser on-chain
   */
  async isFollowing(followerAddress: string, followedAddress: string): Promise<boolean> {
    if (!followerAddress || !followedAddress) return false;
    try {
      const followed = await publicClient.readContract({
        address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
        abi: SOCIAL_CONTRACT_ABI,
        functionName: 'isFollowing',
        args: [followerAddress.toLowerCase() as `0x${string}`, followedAddress.toLowerCase() as `0x${string}`],
      });
      return Boolean(followed);
    } catch (err) {
      console.warn('[ProfileService] isFollowing error:', err);
      return false;
    }
  },

  /**
   * Follow user gaslessly via Smart Account
   */
  async followUser(smartAccountClient: any, targetAddress: string): Promise<string> {
    if (!smartAccountClient?.account) throw new Error('Smart account not ready');
    const hash = await smartAccountClient.writeContract({
      address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
      abi: SOCIAL_CONTRACT_ABI,
      functionName: 'followUser',
      args: [targetAddress.toLowerCase() as `0x${string}`],
    });
    await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
    return hash;
  },

  /**
   * Unfollow user gaslessly via Smart Account
   */
  async unfollowUser(smartAccountClient: any, targetAddress: string): Promise<string> {
    if (!smartAccountClient?.account) throw new Error('Smart account not ready');
    const hash = await smartAccountClient.writeContract({
      address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
      abi: SOCIAL_CONTRACT_ABI,
      functionName: 'unfollowUser',
      args: [targetAddress.toLowerCase() as `0x${string}`],
    });
    await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
    return hash;
  },
};

