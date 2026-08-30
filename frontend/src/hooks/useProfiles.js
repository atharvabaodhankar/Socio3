import { useState, useEffect, useCallback, useMemo } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getMultipleUserProfiles } from '../services/profileService';

export const useProfiles = (userAddresses = []) => {
  const [profiles, setProfiles] = useState({});
  const [loading, setLoading] = useState(false);
  const { provider } = useWeb3();

  // Memoize the addresses array to prevent unnecessary re-renders
  const memoizedAddresses = useMemo(() => {
    return userAddresses.filter(Boolean).map(addr => addr.toLowerCase());
  }, [userAddresses]);

  const fetchProfiles = useCallback(async () => {
    if (!provider || memoizedAddresses.length === 0) return;
    
    try {
      setLoading(true);
      const profilesMap = await getMultipleUserProfiles(provider, memoizedAddresses);
      setProfiles(profilesMap);
    } catch (error) {
      console.error('Error fetching profiles:', error);
      setProfiles({});
    } finally {
      setLoading(false);
    }
  }, [provider, memoizedAddresses]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const getProfile = (address) => {
    return profiles[address?.toLowerCase()] || null;
  };

  const getDisplayName = (address) => {
    const profile = getProfile(address);
    if (profile?.displayName) return profile.displayName;
    if (profile?.username) return profile.username;
    return `${address?.slice(0, 6)}...${address?.slice(-4)}`;
  };

  return {
    profiles,
    loading,
    getProfile,
    getDisplayName,
    refetch: fetchProfiles
  };
};
