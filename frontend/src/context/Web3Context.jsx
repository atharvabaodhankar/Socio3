import React, { createContext, useContext, useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { NETWORK_CONFIG } from '../config/contracts';
import { usePrivyAuth } from '../hooks/usePrivyAuth';
import { useSmartAccount } from '../hooks/useSmartAccount';

const Web3Context = createContext();

export const useWeb3 = () => {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error('useWeb3 must be used within a Web3Provider');
  }
  return context;
};

export const Web3Provider = ({ children }) => {
  const { ready, authenticated, userAddress, login, logout, wallets, createWallet, isCreatingWallet } = usePrivyAuth();
  const { smartAccountClient, smartAccountAddress, isReady: aaReady } = useSmartAccount();

  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // Diagnostics
  useEffect(() => {
    if (ready) {
      console.log('=== Socio3 V2 Auth Diagnostics ===');
      console.log('Privy Ready:', ready);
      console.log('Authenticated:', authenticated);
      console.log('User Address (EOA):', userAddress);
      console.log('Wallets count:', wallets?.length);
      console.log('Wallets array:', wallets);
      console.log('Smart Account Address (AA):', smartAccountAddress);
      console.log('Smart Account Ready:', aaReady);
      console.log('==================================');
    }
  }, [ready, authenticated, userAddress, wallets, smartAccountAddress, aaReady]);

  // Synchronize Ethers provider/signer with Privy active wallet for V1 compat (reads & tips)
  useEffect(() => {
    const syncEthers = async () => {
      // Find embedded wallet first, fallback to first external wallet
      const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
      const activeWallet = embeddedWallet || wallets[0];

      if (authenticated && activeWallet) {
        try {
          const customProvider = await activeWallet.getEthereumProvider();
          const browserProvider = new ethers.BrowserProvider(customProvider);
          const ethersSigner = await browserProvider.getSigner();

          setProvider(browserProvider);
          setSigner(ethersSigner);
        } catch (error) {
          console.error('[Web3Context] Failed to sync ethers provider:', error);
        }
      } else {
        // Fallback public RPC for unauthenticated reads
        const publicProvider = new ethers.JsonRpcProvider(NETWORK_CONFIG.rpcUrl);
        setProvider(publicProvider);
        setSigner(null);
      }
    };

    syncEthers();
  }, [authenticated, wallets]);

  const formatAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const value = {
    // Override account to return the smart account address when ready, fallback to EOA userAddress
    account: smartAccountAddress || userAddress || null,
    provider,
    signer,
    chainId: NETWORK_CONFIG.chainId,
    isConnecting: !ready || isConnecting,
    connectWallet: login,
    disconnectWallet: logout,
    switchToCorrectNetwork: async () => {}, // Privy handles chain switches automatically
    formatAddress,
    isConnected: authenticated,
    isCorrectNetwork: true, // Privy automatically forces correct chain configuration
    
    // V2 specific values
    smartAccountClient,
    smartAccountAddress,
    isSmartAccountReady: aaReady,
    privyUserAddress: userAddress,
    isSmartAccountUser: authenticated && wallets.some(w => w.walletClientType === 'privy'),
    createWallet,
    isCreatingWallet,
  };

  return (
    <Web3Context.Provider value={value}>
      {children}
    </Web3Context.Provider>
  );
};