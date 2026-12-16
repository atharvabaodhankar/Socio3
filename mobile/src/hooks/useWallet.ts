// mobile/src/hooks/useWallet.ts
// Wallet hook connected to real Sparks Service, Privy Auth & Backend Ledger

import { useState, useEffect, useCallback } from 'react';
import {
  SparksBalance,
  SparksTransaction,
  TopSupporter,
} from '@/types/sparks';
import { sparksRepository } from '@/repositories/sparksRepository';
import { TipParams, isValidAddress } from '@/services/sparksService';
import { useAuth } from '@/context/AuthContext';
import { primeSparksBalance } from '@/hooks/useSparksBalance';

export function useWallet() {
  const { user, account, getAccessToken } = useAuth();
  // Same identity the web app uses: smart account when ready, else the wallet.
  // No fallback address: signed-out users have no wallet to show or spend from.
  const activeAddress = account;

  const [balanceData, setBalanceData] = useState<SparksBalance | null>(null);
  const [transactions, setTransactions] = useState<SparksTransaction[]>([]);
  const [topSupporters, setTopSupporters] = useState<TopSupporter[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [tipping, setTipping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    if (!activeAddress) {
      setBalanceData(null);
      setTransactions([]);
      setTopSupporters([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const [bal, txs, supporters] = await Promise.all([
        sparksRepository.getBalance(activeAddress),
        sparksRepository.getTransactions(activeAddress),
        sparksRepository.getTopSupporters(activeAddress),
      ]);

      setBalanceData(
        bal || {
          address: activeAddress,
          balance: 0,
          totalEarned: 0,
          totalSpent: 0,
          welcomeClaimed: false,
        }
      );
      if (bal) primeSparksBalance(activeAddress, bal);
      setTransactions(txs || []);
      setTopSupporters(supporters || []);
    } catch (err: any) {
      console.warn('[useWallet] Backend load error:', err);
      setBalanceData({
        address: activeAddress,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false,
      });
      setTransactions([]);
      setTopSupporters([]);
    } finally {
      setLoading(false);
    }
  }, [activeAddress]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handleClaimWelcome = async (): Promise<boolean> => {
    if (!activeAddress) {
      setError('Please sign in to claim your Welcome Sparks');
      return false;
    }

    if (balanceData?.welcomeClaimed) {
      setMessage('You have already claimed your 50 Welcome Sparks bonus!');
      return false;
    }

    try {
      setClaiming(true);
      setError(null);
      setMessage(null);

      const token = await getAccessToken();
      const res = await sparksRepository.claimWelcome(activeAddress, token);

      if (!res.success) {
        setError(res.error || 'Failed to claim welcome Sparks');
        return false;
      }

      setBalanceData((prev) =>
        prev
          ? {
              ...prev,
              balance: res.newBalance,
              welcomeClaimed: true,
            }
          : null
      );

      await loadWallet();
      setMessage('Successfully claimed 50 Welcome Sparks! ⚡️');
      return true;
    } catch (err: any) {
      setError(err?.message || 'Failed to claim welcome gift');
      return false;
    } finally {
      setClaiming(false);
    }
  };

  const handleSendTip = async (
    params: Omit<TipParams, 'fromAddress'>
  ): Promise<boolean> => {
    if (!activeAddress) {
      setError('Please sign in to send Sparks');
      return false;
    }

    const toAddress = params.toAddress.toLowerCase().trim();

    // Client-side validations
    if (!isValidAddress(toAddress)) {
      setError('Please enter a valid 40-character Ethereum address (0x...)');
      return false;
    }

    if (toAddress === activeAddress.toLowerCase()) {
      setError('Cannot tip your own account');
      return false;
    }

    if (!params.amount || params.amount <= 0) {
      setError('Tip amount must be greater than 0 Sparks');
      return false;
    }

    if (balanceData && balanceData.balance < params.amount) {
      setError(
        `Insufficient Sparks. You have ${balanceData.balance} Sparks, but need ${params.amount} Sparks.`
      );
      return false;
    }

    try {
      setTipping(true);
      setError(null);
      setMessage(null);

      const token = await getAccessToken();
      const res = await sparksRepository.tipCreator(
        {
          fromAddress: activeAddress,
          fromName: user?.username || undefined,
          ...params,
          toAddress,
        },
        token
      );

      if (!res.success) {
        setError(res.error || 'Failed to send Sparks tip');
        return false;
      }

      if (res.senderBalance !== undefined) {
        setBalanceData((prev) =>
          prev ? { ...prev, balance: res.senderBalance! } : null
        );
      }

      await loadWallet();
      setMessage(`Successfully tipped ${params.amount} Sparks! ⚡️`);
      return true;
    } catch (err: any) {
      setError(err?.message || 'Failed to send tip');
      return false;
    } finally {
      setTipping(false);
    }
  };

  return {
    balanceData,
    transactions,
    topSupporters,
    loading,
    claiming,
    tipping,
    message,
    error,
    claimWelcome: handleClaimWelcome,
    sendTip: handleSendTip,
    clearMessage: () => {
      setMessage(null);
      setError(null);
    },
    reloadWallet: loadWallet,
  };
}
