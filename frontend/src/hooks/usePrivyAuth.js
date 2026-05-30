// frontend/src/hooks/usePrivyAuth.js
// Single hook that wraps Privy and gives the rest of the app what it needs.
// This is the ONLY place Privy is imported in the app.
// All components use this hook — they never import from @privy-io/react-auth directly.

import { usePrivy, useWallets } from '@privy-io/react-auth';
import { useEffect, useState } from 'react';

export const usePrivyAuth = () => {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const [userAddress, setUserAddress] = useState(null);

  useEffect(() => {
    if (!authenticated || !wallets.length) {
      setUserAddress(null);
      return;
    }
    // Prefer embedded wallet — fallback to first available wallet
    const embeddedWallet = wallets.find(w => w.walletClientType === 'privy');
    const activeWallet = embeddedWallet || wallets[0];
    setUserAddress(activeWallet?.address || null);
  }, [authenticated, wallets]);

  return {
    ready,                    // boolean — Privy SDK is loaded
    authenticated,            // boolean — user is logged in
    user,                     // Privy user object
    userAddress,              // string | null — the active wallet address (0x...)
    login,                    // Function — opens Privy modal (Google / email / wallet)
    logout,                   // Function — logs out, clears state
    wallets,                  // Array — all wallets (embedded + external)
  };
};
