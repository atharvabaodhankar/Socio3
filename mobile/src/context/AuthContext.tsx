// mobile/src/context/AuthContext.tsx
// Unified Web3 & Privy Authentication Provider for Socio3 Mobile

import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react';
import { Alert } from 'react-native';
import {
  usePrivy,
  useLoginWithOAuth,
  useEmbeddedEthereumWallet,
  usePrivyClient,
} from '@privy-io/expo';
import { useSmartAccount } from '@/hooks/useSmartAccount';
import { apiClient } from '@/services/apiClient';

export interface AuthUser {
  id: string;
  address: string;
  smartAccountAddress?: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl: string;
}

interface AuthContextType {
  user: AuthUser | null;
  account: string | null;
  smartAccountAddress: string | null;
  smartAccountClient: any;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSmartAccountLoading: boolean;
  smartAccountError: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  isSmartAccountUser: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isReady, user: privyUser } = usePrivy();
  const client = usePrivyClient();
  const { login: loginWithOAuth, state: oauthState } = useLoginWithOAuth();
  const { wallets, create: createEmbeddedWallet } = useEmbeddedEthereumWallet();
  const {
    smartAccountClient,
    smartAccountAddress,
    isLoading: isSmartAccountLoading,
    error: smartAccountError,
  } = useSmartAccount();

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // If user is authenticated but has no embedded wallet, automatically create one
  useEffect(() => {
    if (isReady && privyUser && (!wallets || wallets.length === 0)) {
      createEmbeddedWallet()
        .then(() => {
          console.log('[AuthContext] Successfully created embedded Ethereum wallet');
        })
        .catch((err) => {
          console.warn('[AuthContext] Embedded wallet creation notice:', err?.message || err);
        });
    }
  }, [isReady, privyUser, wallets, createEmbeddedWallet]);

  // Derive active user model from Privy state
  const user = useMemo<AuthUser | null>(() => {
    if (!privyUser) return null;

    const embeddedWallet = wallets && wallets.length > 0 ? wallets[0] : null;
    const walletAddress =
      embeddedWallet?.address ||
      (privyUser.linked_accounts?.find((a: any) => a.type === 'wallet') as any)?.address ||
      privyUser.id;

    // Extract Google account info if available
    const googleAccount = privyUser.linked_accounts?.find(
      (a: any) => a.type === 'google_oauth' || a.type === 'google'
    ) as any;

    const email = googleAccount?.email || (privyUser as any).email?.address;
    const displayName =
      googleAccount?.name ||
      (email ? email.split('@')[0] : `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`);
    const username = (email ? email.split('@')[0] : walletAddress.slice(0, 8)).toLowerCase();

    return {
      id: privyUser.id,
      address: walletAddress.toLowerCase(),
      smartAccountAddress: smartAccountAddress ? smartAccountAddress.toLowerCase() : undefined,
      username: username.startsWith('@') ? username : `@${username}`,
      displayName,
      email,
      avatarUrl: `https://effigy.im/a/${walletAddress.toLowerCase()}.png`,
    };
  }, [privyUser, wallets, smartAccountAddress]);

  const isAuthenticated = Boolean(user && user.address);
  const account = user?.smartAccountAddress || user?.address || null;
  const isLoading = !isReady || isLoggingIn || oauthState.status === 'loading';

  // Retrieve genuine verified Privy access token for protected API calls
  const getAccessToken = async (): Promise<string | null> => {
    try {
      if (client?.getAccessToken) {
        return await client.getAccessToken();
      }
      return null;
    } catch (err) {
      console.warn('[AuthContext] Failed to get Privy access token:', err);
      return null;
    }
  };

  // Wire token getter into reusable API client
  useEffect(() => {
    apiClient.setTokenGetter(getAccessToken);
  }, [client]);

  const login = async () => {
    try {
      setIsLoggingIn(true);
      await loginWithOAuth({ provider: 'google' });
    } catch (err: any) {
      console.error('[AuthContext] Google login failed:', err);
      // Show why: a silent failure looks like a button that does nothing.
      const message = err?.message || String(err);
      if (!/cancel/i.test(message)) {
        Alert.alert('Sign-in failed', message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = async () => {
    try {
      if (client?.auth?.logout) {
        await client.auth.logout();
      }
    } catch (err) {
      console.warn('[AuthContext] Logout notice:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        account,
        smartAccountAddress,
        smartAccountClient,
        isAuthenticated,
        isLoading,
        isSmartAccountLoading,
        smartAccountError,
        login,
        logout,
        getAccessToken,
        isSmartAccountUser: Boolean(smartAccountAddress),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
