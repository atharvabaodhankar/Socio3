import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../context/Web3Context';
import { 
  CONTRACT_ADDRESSES, 
  POST_CONTRACT_ABI, 
  SOCIAL_CONTRACT_ABI,
  DEPLOYMENT_BLOCK
} from '../config/contracts';

export const useContracts = () => {
  const { signer, provider } = useWeb3();
  const [postContract, setPostContract] = useState(null);
  const [socialContract, setSocialContract] = useState(null);

  useEffect(() => {
    if (signer && provider) {
      try {
        const postContractInstance = new ethers.Contract(
          CONTRACT_ADDRESSES.POST_CONTRACT,
          POST_CONTRACT_ABI,
          signer
        );

        const socialContractInstance = new ethers.Contract(
          CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          SOCIAL_CONTRACT_ABI,
          signer
        );

        setPostContract(postContractInstance);
        setSocialContract(socialContractInstance);
      } catch (error) {
        console.error('Error initializing contracts:', error);
      }
    }
  }, [signer, provider]);

  // Helper to get fee data with buffer for Polygon Amoy
  const getFeeData = useCallback(async () => {
    if (!provider) return {};
    try {
      const feeData = await provider.getFeeData();
      // Amoy minimum is 25 Gwei
      const minPriorityFee = ethers.parseUnits("30", "gwei"); // 30 for extra safety
      
      const priorityFee = feeData.maxPriorityFeePerGas > minPriorityFee 
        ? feeData.maxPriorityFeePerGas + (feeData.maxPriorityFeePerGas / 5n)
        : minPriorityFee;

      // maxFeePerGas must be >= baseFee + priorityFee
      // We'll use 2x baseFee + priorityFee for a safe head margin
      const baseFee = feeData.maxFeePerGas ? (feeData.maxFeePerGas - feeData.maxPriorityFeePerGas) : minPriorityFee;
      const maxFee = (baseFee * 2n) + priorityFee;
      
      return {
        maxPriorityFeePerGas: priorityFee,
        maxFeePerGas: maxFee > priorityFee ? maxFee : priorityFee + minPriorityFee,
        type: 2 // EIP-1559
      };
    } catch (e) {
      console.warn("Gas estimation failed, using fallback fees");
      return {
        maxPriorityFeePerGas: ethers.parseUnits("35", "gwei"),
        maxFeePerGas: ethers.parseUnits("70", "gwei"),
        type: 2
      };
    }
  }, [provider]);

  // Post contract functions
  const createPost = async (ipfsHash) => {
    if (!postContract) throw new Error('Post contract not initialized');
    const fees = await getFeeData();
    
    try {
      // Estimate gas separately to apply a buffer
      const estimatedGas = await postContract.createPost.estimateGas(ipfsHash, { ...fees });
      // Add 20% buffer to gas limit
      const gasLimit = (estimatedGas * 120n) / 100n;

      const tx = await postContract.createPost(ipfsHash, { ...fees, gasLimit });
      const receipt = await tx.wait();
      
      // Extract post ID from the PostCreated event
      let postId = null;
      for (const log of receipt.logs) {
        try {
          const parsed = postContract.interface.parseLog(log);
          if (parsed && parsed.name === 'PostCreated') {
            postId = Number(parsed.args.postId);
            break;
          }
        } catch (e) { continue; }
      }
      
      if (!postId) {
        const postCount = await postContract.postCount();
        postId = Number(postCount);
      }
      
      return { tx, receipt, postId };
    } catch (error) {
      console.error('Error creating post:', error);
      throw error;
    }
  };

  const getAllPosts = async () => {
    if (!postContract) throw new Error('Post contract not initialized');
    try {
      const posts = await postContract.getAllPosts();
      return posts;
    } catch (error) {
      console.error('Error fetching posts:', error);
      throw error;
    }
  };

  const getPostsByAuthor = async (authorAddress) => {
    if (!postContract) throw new Error('Post contract not initialized');
    try {
      const posts = await postContract.getPostsByAuthor(authorAddress);
      return posts;
    } catch (error) {
      console.error('Error fetching posts by author:', error);
      throw error;
    }
  };

  // Social contract functions
  const followUser = async (userAddress) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    const fees = await getFeeData();
    try {
      const estimatedGas = await socialContract.followUser.estimateGas(userAddress, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;
      const tx = await socialContract.followUser(userAddress, { ...fees, gasLimit });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error following user:', error);
      throw error;
    }
  };

  const unfollowUser = async (userAddress) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    const fees = await getFeeData();
    try {
      const estimatedGas = await socialContract.unfollowUser.estimateGas(userAddress, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;
      const tx = await socialContract.unfollowUser(userAddress, { ...fees, gasLimit });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error unfollowing user:', error);
      throw error;
    }
  };

  const likePost = async (postId) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    const fees = await getFeeData();
    try {
      const estimatedGas = await socialContract.likePost.estimateGas(postId, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;
      const tx = await socialContract.likePost(postId, { ...fees, gasLimit });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error liking post:', error);
      throw error;
    }
  };

  const unlikePost = async (postId) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    const fees = await getFeeData();
    try {
      const estimatedGas = await socialContract.unlikePost.estimateGas(postId, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;
      const tx = await socialContract.unlikePost(postId, { ...fees, gasLimit });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error unliking post:', error);
      throw error;
    }
  };

  const tipPost = async (postId, recipientAddress, amount) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    const fees = await getFeeData();
    try {
      const value = ethers.parseEther(amount.toString());
      const estimatedGas = await socialContract.tipPost.estimateGas(postId, recipientAddress, { ...fees, value });
      const gasLimit = (estimatedGas * 120n) / 100n;
      
      const tx = await socialContract.tipPost(postId, recipientAddress, {
        value,
        ...fees,
        gasLimit
      });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error tipping post:', error);
      throw error;
    }
  };

  const reportPost = async (postId, reportType, reason) => {
    if (!postContract) throw new Error('Post contract not initialized');
    const fees = await getFeeData();
    try {
      const estimatedGas = await postContract.reportPost.estimateGas(postId, reportType, reason, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;
      
      const tx = await postContract.reportPost(postId, reportType, reason, { ...fees, gasLimit });
      await tx.wait();
      return tx;
    } catch (error) {
      console.error('Error reporting post:', error);
      throw error;
    }
  };

  const getReportCount = async (postId) => {
    if (!postContract) throw new Error('Post contract not initialized');
    
    try {
      const count = await postContract.getReportCount(postId);
      return Number(count);
    } catch (error) {
      console.error('Error getting report count:', error);
      return 0;
    }
  };

  const hasUserReported = async (postId, userAddress) => {
    if (!postContract) {
      console.log('Post contract not ready yet for report check');
      return false; // Return default value instead of throwing
    }
    
    try {
      const hasReported = await postContract.hasReported(postId, userAddress);
      return hasReported;
    } catch (error) {
      console.error('Error checking if user has reported:', error);
      return false;
    }
  };

  const isFollowing = async (followerAddress, followedAddress) => {
    if (!socialContract) {
      console.log('Social contract not ready yet');
      return false; // Return default value instead of throwing
    }
    
    try {
      return await socialContract.isFollowing(followerAddress, followedAddress);
    } catch (error) {
      console.error('Error checking follow status:', error);
      return false; // Return default value on error
    }
  };

  const hasUserLiked = async (postId, userAddress) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    
    try {
      return await socialContract.hasUserLiked(postId, userAddress);
    } catch (error) {
      console.error('Error checking like status:', error);
      throw error;
    }
  };

  const getFollowerCount = async (userAddress) => {
    if (!socialContract) {
      console.log('Social contract not ready yet');
      return 0; // Return default value instead of throwing
    }
    
    try {
      const count = await socialContract.getFollowerCount(userAddress);
      return Number(count);
    } catch (error) {
      console.error('Error getting follower count:', error);
      return 0; // Return default value on error
    }
  };

  const getLikesCount = async (postId) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    
    try {
      const count = await socialContract.getLikesCount(postId);
      return Number(count);
    } catch (error) {
      console.error('Error getting likes count:', error);
      throw error;
    }
  };

  const getTipsAmount = async (postId) => {
    if (!socialContract) throw new Error('Social contract not initialized');
    
    try {
      const amount = await socialContract.getTipsAmount(postId);
      return ethers.formatEther(amount);
    } catch (error) {
      console.error('Error getting tips amount:', error);
      throw error;
    }
  };

  // Helper for safety with large block ranges on some RPCs (Adaptive version)
  const queryFilterChunked = useCallback(async (contract, filter, fromBlock) => {
    if (!provider) return [];
    
    try {
      const latestBlock = await provider.getBlockNumber();
      // Start fresh each call - don't carry over degraded chunk size from previous failures
      let CHUNK_SIZE = 500;
      let allLogs = [];
      
      let currentFrom = fromBlock;
      while (currentFrom <= latestBlock) {
        const currentTo = Math.min(currentFrom + CHUNK_SIZE - 1, latestBlock);
        
        try {
          console.log(`[queryFilterChunked] Fetching logs from ${currentFrom} to ${currentTo}`);
          const logs = await contract.queryFilter(filter, currentFrom, currentTo);
          allLogs = [...allLogs, ...logs];
          currentFrom = currentTo + 1;
          
          // Small delay to prevent hitting rate limits
          if (currentFrom <= latestBlock) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        } catch (error) {
          // If we hit a block range limit, try halving the chunk size
          const errorMsg = (error.message || "").toLowerCase();
          if ((errorMsg.includes("block range") || errorMsg.includes("limit") || errorMsg.includes("-32603") || errorMsg.includes("range exceeds")) && CHUNK_SIZE > 10) {
            console.warn(`[queryFilterChunked] Range limit hit, retrying with smaller chunks (halving from ${CHUNK_SIZE})`);
            CHUNK_SIZE = Math.max(10, Math.floor(CHUNK_SIZE / 2));
            continue;
          }
          throw error;
        }
      }
      return allLogs;
    } catch (err) {
      console.error('[queryFilterChunked] Fatal Error:', err);
      return [];
    }
  }, [provider]);

  const getFollowers = useCallback(async (userAddress) => {
    if (!socialContract) return [];
    
    try {
      // Get all follow/unfollow events involving this user as the target
      const followFilter = socialContract.filters.UserFollowed(null, userAddress);
      const unfollowFilter = socialContract.filters.UserUnfollowed(null, userAddress);
      
      const [followEvents, unfollowEvents] = await Promise.all([
        queryFilterChunked(socialContract, followFilter, DEPLOYMENT_BLOCK),
        queryFilterChunked(socialContract, unfollowFilter, DEPLOYMENT_BLOCK)
      ]);

      // Combine and sort events by block number and log index
      const allEvents = [
        ...followEvents.map(e => ({ type: 'follow', follower: e.args[0], block: e.blockNumber, index: e.index })),
        ...unfollowEvents.map(e => ({ type: 'unfollow', follower: e.args[0], block: e.blockNumber, index: e.index }))
      ].sort((a, b) => {
        if (a.block !== b.block) return a.block - b.block;
        return a.index - b.index;
      });

      // Reconstruct state
      const followers = new Set();
      allEvents.forEach(event => {
        if (event.type === 'follow') {
          followers.add(event.follower);
        } else {
          followers.delete(event.follower);
        }
      });

      return Array.from(followers);
    } catch (error) {
      console.error('Error getting followers:', error);
      return [];
    }
  }, [socialContract, queryFilterChunked]);

  const getFollowing = useCallback(async (userAddress) => {
    if (!socialContract) return [];
    
    try {
      // Get all follow/unfollow events where this user is the actor
      const followFilter = socialContract.filters.UserFollowed(userAddress, null);
      const unfollowFilter = socialContract.filters.UserUnfollowed(userAddress, null);
      
      const [followEvents, unfollowEvents] = await Promise.all([
        queryFilterChunked(socialContract, followFilter, DEPLOYMENT_BLOCK),
        queryFilterChunked(socialContract, unfollowFilter, DEPLOYMENT_BLOCK)
      ]);

      // Combine and sort events
      const allEvents = [
        ...followEvents.map(e => ({ type: 'follow', followed: e.args[1], block: e.blockNumber, index: e.index })),
        ...unfollowEvents.map(e => ({ type: 'unfollow', followed: e.args[1], block: e.blockNumber, index: e.index }))
      ].sort((a, b) => {
        if (a.block !== b.block) return a.block - b.block;
        return a.index - b.index;
      });

      // Reconstruct state
      const following = new Set();
      allEvents.forEach(event => {
        if (event.type === 'follow') {
          following.add(event.followed);
        } else {
          following.delete(event.followed);
        }
      });

      return Array.from(following);
    } catch (error) {
      console.error('Error getting following:', error);
      return [];
    }
  }, [socialContract, queryFilterChunked]);

  return {
    postContract,
    socialContract,
    // Contract readiness
    contractsReady: !!(postContract && socialContract),
    // Post functions
    createPost,
    getAllPosts,
    getPostsByAuthor,
    reportPost,
    getReportCount,
    hasUserReported,
    // Social functions
    followUser,
    unfollowUser,
    likePost,
    unlikePost,
    tipPost,
    isFollowing,
    hasUserLiked,
    getFollowerCount,
    getLikesCount,
    getTipsAmount,
    getFollowers,
    getFollowing
  };
};