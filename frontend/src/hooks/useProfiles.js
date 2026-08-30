import { useState, useEffect, useCallback, useMemo } from 'react';
import { useWeb3 } from '../context/Web3Context';
import { getMultipleUserProfiles } from '../services/profileService';

export const useProfiles = (userAddresses = []) => {
  const [profiles, setProfiles] = useState({});
  const [loading, setLoading] = useState(false);
  const { provider } = useWeb3();

  // Normalize and join address list into a stable string key
  const addressesString = useMemo(() => {
    if (!userAddresses) return '';
    const list = Array.isArray(userAddresses) ? userAddresses : [userAddresses];
    return Array.from(new Set(list.filter(Boolean).map(a => a.toLowerCase()))).sort().join(',');
  }, [Array.isArray(userAddresses) ? userAddresses.join(',') : userAddresses]);

  const fetchProfiles = useCallback(async () => {
    if (!provider || !addressesString) return;
    const addressList = addressesString.split(',').filter(Boolean);
    if (addressList.length === 0) return;
    
    try {
      setLoading(true);
      const profilesMap = await getMultipleUserProfiles(provider, addressList);
      setProfiles(prev => ({ ...prev, ...profilesMap }));
    } catch (error) {
      console.error('Error fetching profiles:', error);
    } finally {
      setLoading(false);
    }
  }, [provider, addressesString]);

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
