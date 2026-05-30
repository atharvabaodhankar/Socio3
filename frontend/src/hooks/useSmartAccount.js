// frontend/src/hooks/useSmartAccount.js
// Wires Privy embedded wallet → Smart Account initialization.
// The rest of the app uses smartAccountClient for all contract writes.

import { useState, useEffect } from 'react';
import { useWallets } from '@privy-io/react-auth';
import { initSmartAccount } from '../utils/smartAccount';

export const useSmartAccount = () => {
  const { wallets } = useWallets();
  const [smartAccountClient, setSmartAccountClient] = useState(null);
  const [smartAccountAddress, setSmartAccountAddress] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    // Prefer embedded wallet, fallback to first external wallet
    const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
    const activeWallet = embeddedWallet || wallets[0];

    if (!activeWallet) {
      setSmartAccountClient(null);
      setSmartAccountAddress(null);
      setIsReady(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    activeWallet.getEthereumProvider()
      .then(async (provider) => {
        if (!active) return;

        // Convert Privy provider to viem account
        const { createWalletClient, custom } = await import('viem');
        const { polygonAmoy } = await import('viem/chains');
        const walletClient = createWalletClient({ chain: polygonAmoy, transport: custom(provider) });
        const [address] = await walletClient.getAddresses();
        const viemAccount = {
          address,
          type: 'local',
          source: 'custom',
          signMessage: (msg) => walletClient.signMessage({ account: address, ...msg }),
          signTypedData: (data) => walletClient.signTypedData({ account: address, ...data }),
          signTransaction: () => { throw new Error('Smart account owner does not sign transactions directly'); }
        };

        const { smartAccountClient: client, smartAccountAddress: addr } = await initSmartAccount(viemAccount);
        
        if (active) {
          setSmartAccountClient(client);
          setSmartAccountAddress(addr);
          setIsReady(true);
        }
      })
      .catch((err) => {
        if (active) {
          console.error('[SmartAccount] Init failed:', err);
          setError(err.message || 'Smart account initialization failed');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [wallets]);

  return { smartAccountClient, smartAccountAddress, isReady, isLoading, error };
};
