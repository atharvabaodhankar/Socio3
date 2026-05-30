import { ethers } from "ethers";
import { uploadToPinata, getIPFSUrl, fetchFromIPFS } from "../config/pinata";
import { CONTRACT_ADDRESSES, PROFILE_CONTRACT_ABI } from "../config/contracts";
import { createPublicClient, http } from "viem";
import { polygonAmoy } from "viem/chains";

const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://rpc-amoy.polygon.technology';
const globalPublicClient = createPublicClient({
  chain: polygonAmoy,
  transport: http(RPC_URL),
});

// Helper to get fee data with buffer for Polygon Amoy
const getFeeData = async (provider) => {
  try {
    const feeData = await provider.getFeeData();
    const minPriorityFee = ethers.parseUnits("30", "gwei"); // Use 30 for safety on Amoy
    
    const priorityFee = feeData.maxPriorityFeePerGas > minPriorityFee 
      ? feeData.maxPriorityFeePerGas + (feeData.maxPriorityFeePerGas / 5n)
      : minPriorityFee;

    const baseFee = feeData.maxFeePerGas ? (feeData.maxFeePerGas - feeData.maxPriorityFeePerGas) : minPriorityFee;
    const maxFee = (baseFee * 2n) + priorityFee;
    
    return {
      maxPriorityFeePerGas: priorityFee,
      maxFeePerGas: maxFee > priorityFee ? maxFee : priorityFee + minPriorityFee,
      type: 2
    };
  } catch (error) {
    console.warn("Could not fetch fee data, using defaults", error);
    return {
      maxPriorityFeePerGas: ethers.parseUnits("35", "gwei"),
      maxFeePerGas: ethers.parseUnits("70", "gwei"),
      type: 2
    };
  }
};

// Save user profile to blockchain + IPFS
export const saveUserProfile = async (signerOrSmartClient, profileData) => {
  try {
    console.log("=== SAVE USER PROFILE CALLED ===");
    
    const isSmartClient = signerOrSmartClient && typeof signerOrSmartClient.writeContract === 'function';
    let userAddress;
    
    if (isSmartClient) {
      userAddress = signerOrSmartClient.account.address;
    } else {
      userAddress = await signerOrSmartClient.getAddress();
    }

    // Upload profile data to IPFS
    const profileBlob = new Blob([JSON.stringify(profileData)], { type: "application/json" });
    const profileFile = new File([profileBlob], "profile.json", { type: "application/json" });

    // Upload profile JSON
    const formData = new FormData();
    formData.append('file', profileFile);
    formData.append('pinataMetadata', JSON.stringify({ name: `socio3-profile-${Date.now()}` }));
    
    const { PINATA_CONFIG } = await import("../config/pinata");
    const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
      method: 'POST',
      headers: {
        'pinata_api_key': PINATA_CONFIG.apiKey,
        'pinata_secret_api_key': PINATA_CONFIG.apiSecret
      },
      body: formData
    });

    if (!response.ok) throw new Error(`IPFS upload failed: ${response.status}`);
    const uploadResult = await response.json();
    const ipfsHash = uploadResult.IpfsHash;

    let txHash = '';
    
    if (isSmartClient) {
      console.log("Saving profile gaslessly via Smart Account Client...");
      
      let hasProfile = false;
      try {
        hasProfile = await globalPublicClient.readContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'hasProfile',
          args: [userAddress]
        });
      } catch (e) {
        console.warn("hasProfile read failed, defaulting to false", e);
        hasProfile = false;
      }

      let hash;
      if (hasProfile) {
        console.log("Updating profile gaslessly...");
        hash = await signerOrSmartClient.writeContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'updateProfile',
          args: [ipfsHash]
        });
      } else {
        console.log("Creating profile gaslessly...");
        const username = profileData.username || "";
        hash = await signerOrSmartClient.writeContract({
          address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
          abi: PROFILE_CONTRACT_ABI,
          functionName: 'createProfile',
          args: [ipfsHash, username]
        });
      }

      const { waitForTransactionReceipt } = await import('viem/actions');
      const receipt = await waitForTransactionReceipt(globalPublicClient, { hash, timeout: 120_000 });
      if (receipt.status !== 'success') throw new Error("Transaction reverted on-chain");
      txHash = hash;

      // Optional: Username update if changed
      if (hasProfile && profileData.username) {
        try {
          const current = await globalPublicClient.readContract({
            address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
            abi: PROFILE_CONTRACT_ABI,
            functionName: 'getUsername',
            args: [userAddress]
          });
          if (current !== profileData.username) {
             const utxHash = await signerOrSmartClient.writeContract({
               address: CONTRACT_ADDRESSES.PROFILE_CONTRACT,
               abi: PROFILE_CONTRACT_ABI,
               functionName: 'updateUsername',
               args: [profileData.username]
             });
             await waitForTransactionReceipt(globalPublicClient, { hash: utxHash, timeout: 120_000 });
          }
        } catch (e) { console.warn("Username update failed", e); }
      }

    } else {
      // Fallback MetaMask Ethers write flow
      const provider = signerOrSmartClient.provider;
      const fees = await getFeeData(provider);
      console.log("Using gas fees:", fees);

      const contract = new ethers.Contract(CONTRACT_ADDRESSES.PROFILE_CONTRACT, PROFILE_CONTRACT_ABI, signerOrSmartClient);
      
      let hasProfile = false;
      try {
        hasProfile = await contract.hasProfile(userAddress);
      } catch (e) { hasProfile = false; }

      let tx;
      if (hasProfile) {
        console.log("Updating profile with fees...");
        const estimatedGas = await contract.updateProfile.estimateGas(ipfsHash, { ...fees });
        const gasLimit = (estimatedGas * 120n) / 100n;
        tx = await contract.updateProfile(ipfsHash, { ...fees, gasLimit });
      } else {
        console.log("Creating profile with fees...");
        const username = profileData.username || "";
        const estimatedGas = await contract.createProfile.estimateGas(ipfsHash, username, { ...fees });
        const gasLimit = (estimatedGas * 120n) / 100n;
        tx = await contract.createProfile(ipfsHash, username, { ...fees, gasLimit });
      }

      const receipt = await tx.wait();
      if (receipt.status === 0) throw new Error("Transaction failed");
      txHash = tx.hash;

      // Optional: Username update if changed
      if (hasProfile && profileData.username) {
         try {
           const current = await contract.getUsername(userAddress);
           if (current !== profileData.username) {
              const estimatedGas = await contract.updateUsername.estimateGas(profileData.username, { ...fees });
              const gasLimit = (estimatedGas * 120n) / 100n;
              const utx = await contract.updateUsername(profileData.username, { ...fees, gasLimit });
              await utx.wait();
           }
         } catch (e) { console.warn("Username update failed", e); }
      }
    }

    return { ...profileData, ipfsHash, exists: true, timestamp: Date.now(), transactionHash: txHash };
  } catch (error) {
    console.error("Error saving profile:", error);
    throw error;
  }
};

// Get user profile from blockchain (via The Graph) + IPFS
export const getUserProfile = async (provider, userAddress) => {
  try {
    console.log('[getUserProfile] Fetching profile for:', userAddress);
    
    // Import here to avoid circular dependency
    const { getUserFromGraph } = await import("./graphService");

    // 1. Get profile metadata from The Graph (INSTANT)
    const graphUser = await getUserFromGraph(userAddress);
    
    console.log('[getUserProfile] Graph data:', graphUser);

    if (!graphUser || !graphUser.profileIpfsHash) {
      console.log('[getUserProfile] Profile does not exist in Graph, returning default');
      return getDefaultProfile(userAddress);
    }

    const { profileIpfsHash: ipfsHash, profileUpdatedAt: timestamp } = graphUser;

    // 2. Fetch rich profile data from IPFS (bio, images, etc.)
    try {
      const response = await fetchFromIPFS(ipfsHash);
      if (!response.ok) {
        throw new Error(`IPFS fetch failed: ${response.status}`);
      }

      const profileData = await response.json();
      console.log('[getUserProfile] Profile data from IPFS:', profileData);

      return {
        ...profileData,
        userAddress: userAddress.toLowerCase(),
        username: graphUser.username || profileData.username || '',
        ipfsHash,
        timestamp: Number(timestamp),
        exists: true,
      };
    } catch (fetchError) {
      console.error('[getUserProfile] IPFS fetch error:', fetchError.message);
      
      // Fallback: Return what we have from The Graph
      return {
        userAddress: userAddress.toLowerCase(),
        username: graphUser.username || '',
        displayName: graphUser.username || '',
        bio: '',
        website: '',
        twitter: '',
        instagram: '',
        profileImage: '',
        coverImage: '',
        ipfsHash,
        timestamp: Number(timestamp),
        exists: true,
      };
    }
  } catch (error) {
    console.error("[getUserProfile] Error getting profile:", error);
    return getDefaultProfile(userAddress);
  }
};

// Get username for a user address
export const getUsername = async (provider, userAddress) => {
  try {
    const contract = new ethers.Contract(
      CONTRACT_ADDRESSES.PROFILE_CONTRACT,
      PROFILE_CONTRACT_ABI,
      provider
    );
    const username = await contract.getUsername(userAddress);
    return username || null;
  } catch (error) {
    console.error("Error getting username:", error);
    return null;
  }
};

// Get multiple usernames (for displaying in posts/comments)
export const getMultipleUsernames = async (provider, userAddresses) => {
  try {
    const usernames = {};

    const promises = userAddresses.map(async (address) => {
      const username = await getUsername(provider, address);
      usernames[address.toLowerCase()] = username;
    });

    await Promise.all(promises);
    return usernames;
  } catch (error) {
    console.error("Error getting multiple usernames:", error);
    const usernames = {};
    userAddresses.forEach((address) => {
      usernames[address.toLowerCase()] = null;
    });
    return usernames;
  }
};

// Check if username is available
export const isUsernameAvailable = async (provider, username) => {
  try {
    const contract = new ethers.Contract(
      CONTRACT_ADDRESSES.PROFILE_CONTRACT,
      PROFILE_CONTRACT_ABI,
      provider
    );
    return await contract.isUsernameAvailable(username);
  } catch (error) {
    console.error("Error checking username availability:", error);
    return false;
  }
};

// Get multiple user profiles (for displaying in posts/comments)
export const getMultipleUserProfiles = async (provider, userAddresses) => {
  try {
    const profiles = {};

    const promises = userAddresses.map(async (address) => {
      const profile = await getUserProfile(provider, address);
      profiles[address.toLowerCase()] = profile;
    });

    await Promise.all(promises);
    return profiles;
  } catch (error) {
    console.error("Error getting multiple profiles:", error);
    const profiles = {};
    userAddresses.forEach((address) => {
      profiles[address.toLowerCase()] = getDefaultProfile(address);
    });
    return profiles;
  }
};

// Default profile structure
const getDefaultProfile = (userAddress) => ({
  userAddress: userAddress?.toLowerCase() || "",
  username: "",
  displayName: "",
  bio: "",
  website: "",
  twitter: "",
  profileImage: "",
  coverImage: "",
  ipfsHash: "",
  timestamp: 0,
  exists: false,
});

// Helper function to format profile for display
export const formatProfileForDisplay = (profile, userAddress) => {
  if (!profile) {
    return getDefaultProfile(userAddress);
  }

  return {
    ...getDefaultProfile(userAddress),
    ...profile,
    displayName:
      profile.displayName ||
      profile.username ||
      `User ${userAddress?.slice(2, 8)}`,
  };
};

// Helper function to get display name (username or formatted address)
export const getDisplayName = (profile, userAddress) => {
  if (profile?.username) return profile.username;
  if (profile?.displayName) return profile.displayName;
  return `${userAddress?.slice(0, 6)}...${userAddress?.slice(-4)}`;
};
