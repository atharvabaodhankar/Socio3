import { usePrivy, useWallets, useCreateWallet } from '@privy-io/react-auth';
import { useEffect, useState, useRef } from 'react';

export const usePrivyAuth = () => {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { createWallet } = useCreateWallet();
  const [userAddress, setUserAddress] = useState(null);
  const [isCreatingWallet, setIsCreatingWallet] = useState(false);
  const createAttemptedRef = useRef(false);

  // 1. Resolve active wallet address across all possible Privy sources
  useEffect(() => {
    if (!authenticated) {
      setUserAddress(null);
      createAttemptedRef.current = false;
      return;
    }

    // A. Check embedded wallet in active wallets list
    const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
    if (embeddedWallet?.address) {
      setUserAddress(embeddedWallet.address);
      return;
    }

    // B. Check user.wallet from Privy user object
    if (user?.wallet?.address) {
      setUserAddress(user.wallet.address);
      return;
    }

    // C. Check any linked wallet in user.linkedAccounts
    const linkedWallet = user?.linkedAccounts?.find(a => a.type === 'wallet');
    if (linkedWallet?.address) {
      setUserAddress(linkedWallet.address);
      return;
    }

    // D. Fallback to first available wallet
    if (wallets.length > 0 && wallets[0]?.address) {
      setUserAddress(wallets[0].address);
      return;
    }

    setUserAddress(null);
  }, [authenticated, wallets, user]);

  // 2. Auto-create embedded wallet if authenticated user has no wallet
  useEffect(() => {
    if (!ready || !authenticated || createAttemptedRef.current) return;

    const hasEmbeddedWallet = 
      wallets.some(w => w.walletClientType === 'privy') || 
      user?.wallet?.walletClientType === 'privy' ||
      user?.linkedAccounts?.some(a => a.type === 'wallet' && a.walletClientType === 'privy');

    if (!hasEmbeddedWallet) {
      createAttemptedRef.current = true;
      setIsCreatingWallet(true);
      console.log('[usePrivyAuth] Authenticated user has no embedded wallet, creating one now...');

      createWallet()
        .then((newWallet) => {
          console.log('[usePrivyAuth] Successfully created embedded wallet:', newWallet?.address);
          if (newWallet?.address) {
            setUserAddress(newWallet.address);
          }
        })
        .catch((err) => {
          console.warn('[usePrivyAuth] createWallet notice:', err?.message || err);
        })
        .finally(() => {
          setIsCreatingWallet(false);
        });
    }
  }, [ready, authenticated, wallets, user, createWallet]);

  return {
    ready,                    // boolean — Privy SDK is loaded
    authenticated,            // boolean — user is logged in
    user,                     // Privy user object
    userAddress,              // string | null — the active wallet address (0x...)
    login,                    // Function — opens Privy modal (Google / email / wallet)
    logout,                   // Function — logs out, clears state
    wallets,                  // Array — all wallets (embedded + external)
    createWallet,             // Function — explicitly create embedded wallet
    isCreatingWallet,         // boolean — wallet creation in progress
  };
};
