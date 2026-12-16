// mobile/src/hooks/useSmartAccount.ts
// Wires Privy embedded wallet → Pimlico ERC-4337 Smart Account initialization
// Reference: frontend/src/hooks/useSmartAccount.js

import { useState, useEffect } from 'react';
import { useEmbeddedEthereumWallet } from '@privy-io/expo';
import { createWalletClient, custom } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { initSmartAccount } from '@/utils/smartAccount';

export interface UseSmartAccountResult {
  smartAccountClient: any;
  smartAccountAddress: string | null;
  isReady: boolean;
  isLoading: boolean;
  error: string | null;
}

export const useSmartAccount = (): UseSmartAccountResult => {
  const { wallets } = useEmbeddedEthereumWallet();
  const [smartAccountClient, setSmartAccountClient] = useState<any>(null);
  const [smartAccountAddress, setSmartAccountAddress] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    // Retrieve active embedded wallet from Privy
    const embeddedWallet = wallets && wallets.length > 0 ? wallets[0] : null;

    if (!embeddedWallet) {
      setSmartAccountClient(null);
      setSmartAccountAddress(null);
      setIsReady(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    embeddedWallet
      .getProvider()
      .then(async (provider: any) => {
        if (!active) return;

        // Convert Privy provider to viem wallet client
        const walletClient = createWalletClient({
          chain: polygonAmoy,
          transport: custom(provider),
        });

        const [address] = await walletClient.getAddresses();
        const viemAccount = {
          address,
          type: 'local' as const,
          source: 'custom' as const,
          signMessage: (msg: any) => walletClient.signMessage({ account: address, ...msg }),
          signTypedData: (data: any) => walletClient.signTypedData({ account: address, ...data }),
          signTransaction: () => {
            throw new Error('Smart account owner does not sign transactions directly');
          },
        };

        const { smartAccountClient: client, smartAccountAddress: addr } = await initSmartAccount(
          viemAccount
        );

        if (active) {
          setSmartAccountClient(client);
          setSmartAccountAddress(addr);
          setIsReady(true);
        }
      })
      .catch((err: any) => {
        if (active) {
          console.error('[SmartAccount] Initialization failed:', err);
          setError(err?.message || 'Smart account initialization failed');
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
