import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../context/Web3Context';
import { 
  CONTRACT_ADDRESSES, 
  POST_CONTRACT_ABI, 
  SOCIAL_CONTRACT_ABI
} from '../config/contracts';
import { createPublicClient, http, parseEther } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { waitForTransactionReceipt } from 'viem/actions';

const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://rpc-amoy.polygon.technology';
export const globalPublicClient = createPublicClient({
  chain: polygonAmoy,
  transport: http(RPC_URL),
});

export const useContracts = () => {
  const { signer, provider, smartAccountClient, smartAccountAddress } = useWeb3();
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
    // Phase 4: Use smart account if available (sponsored, gasless)
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Creating post gaslessly via smart account:', ipfsHash);
        
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.POST_CONTRACT,
          abi: POST_CONTRACT_ABI,
          functionName: 'createPost',
          args: [ipfsHash]
        });

        const receipt = await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        
        if (receipt.status !== 'success') {
          throw new Error('Transaction reverted on-chain');
        }

        // Get new post ID from count
        let postId = null;
        if (postContract) {
          try {
            const postCount = await postContract.postCount();
            postId = Number(postCount);
          } catch (e) {
            console.warn('[useContracts] Failed to fetch post count:', e);
          }
        }

        return { tx: { hash }, receipt, postId };
      } catch (error) {
        console.error('Error creating post gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
    if (!postContract) throw new Error('Post contract not initialized');
    const fees = await getFeeData();
    
    try {
      const estimatedGas = await postContract.createPost.estimateGas(ipfsHash, { ...fees });
      const gasLimit = (estimatedGas * 120n) / 100n;

      const tx = await postContract.createPost(ipfsHash, { ...fees, gasLimit });
      const receipt = await tx.wait();
      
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
      console.error('Error creating post via MetaMask:', error);
      throw error;
    }
  };

  // Social contract functions
  const followUser = async (userAddress) => {
    // Phase 4: Use smart account if available
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Following user gaslessly:', userAddress);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'followUser',
          args: [userAddress]
        });

        await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash };
      } catch (error) {
        console.error('Error following user gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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
    // Phase 4: Use smart account if available
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Unfollowing user gaslessly:', userAddress);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'unfollowUser',
          args: [userAddress]
        });

        await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash };
      } catch (error) {
        console.error('Error unfollowing user gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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
    // Phase 4: Use smart account if available
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Liking post gaslessly:', postId);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'likePost',
          args: [BigInt(postId)]
        });

        await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash };
      } catch (error) {
        console.error('Error liking post gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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
    // Phase 4: Use smart account if available
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Unliking post gaslessly:', postId);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'unlikePost',
          args: [BigInt(postId)]
        });

        await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash };
      } catch (error) {
        console.error('Error unliking post gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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
    // Phase 4: Use smart account if available (covers gas, user pays tip)
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Tipping post via smart account:', postId, recipientAddress, amount);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.SOCIAL_CONTRACT,
          abi: SOCIAL_CONTRACT_ABI,
          functionName: 'tipPost',
          args: [BigInt(postId), recipientAddress],
          value: parseEther(amount.toString())
        });

        const receipt = await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash, receipt };
      } catch (error) {
        console.error('Error tipping post gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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
    // Phase 4: Use smart account if available
    if (smartAccountClient) {
      try {
        console.log('[useContracts] Reporting post gaslessly:', postId, reportType, reason);
        const hash = await smartAccountClient.writeContract({
          address: CONTRACT_ADDRESSES.POST_CONTRACT,
          abi: POST_CONTRACT_ABI,
          functionName: 'reportPost',
          args: [BigInt(postId), Number(reportType), reason]
        });

        await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
        return { hash };
      } catch (error) {
        console.error('Error reporting post gaslessly:', error);
        throw error;
      }
    }

    // Fallback: standard MetaMask Ethers write flow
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

  const hasUserReported = useCallback(async (postId, userAddress) => {
    if (!postId || !userAddress) return false;
    try {
      if (globalPublicClient) {
        return await globalPublicClient.readContract({
          address: CONTRACT_ADDRESSES.POST_CONTRACT,
          abi: POST_CONTRACT_ABI,
          functionName: 'hasReported',
          args: [BigInt(postId), userAddress]
        });
      }
      if (postContract) {
        return await postContract.hasReported(postId, userAddress);
      }
    } catch (err) {
      console.warn('[useContracts] Error checking hasReported:', err);
    }
    return false;
  }, [postContract]);

  const getReportCount = useCallback(async (postId) => {
    if (!postId) return 0;
    try {
      if (globalPublicClient) {
        const count = await globalPublicClient.readContract({
          address: CONTRACT_ADDRESSES.POST_CONTRACT,
          abi: POST_CONTRACT_ABI,
          functionName: 'getReportCount',
          args: [BigInt(postId)]
        });
        return Number(count);
      }
      if (postContract) {
        const count = await postContract.getReportCount(postId);
        return Number(count);
      }
    } catch (err) {
      console.warn('[useContracts] Error checking getReportCount:', err);
    }
    return 0;
  }, [postContract]);

  return {
    postContract,
    socialContract,
    // Contract readiness shimed for both structures
    contractsReady: !!(smartAccountClient || (postContract && socialContract)),
    // Post write functions
    createPost,
    reportPost,
    hasUserReported,
    getReportCount,
    // Social write functions
    followUser,
    unfollowUser,
    likePost,
    unlikePost,
    tipPost
  };
};