// mobile/src/hooks/useWallet.ts
// Wallet hook connected to real Sparks Service & Backend Ledger

import { useState, useEffect, useCallback } from 'react';
import { SparksBalance, SparksTransaction } from '@/types/sparks';
import { sparksRepository } from '@/repositories/sparksRepository';
import { TipParams } from '@/services/sparksService';
import { useAuth } from '@/context/AuthContext';

export function useWallet() {
  const { user, getAccessToken } = useAuth();
  const activeAddress = user?.smartAccountAddress || user?.address || '0xf5caf845421a21d2326f3ba04fb99ed0f75b8465';

  const [balanceData, setBalanceData] = useState<SparksBalance | null>(null);
  const [transactions, setTransactions] = useState<SparksTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    try {
      setLoading(true);
      const [bal, txs] = await Promise.all([
        sparksRepository.getBalance(activeAddress),
        sparksRepository.getTransactions(activeAddress),
      ]);

      setBalanceData(bal || {
        address: activeAddress,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false,
      });
      setTransactions(txs || []);
    } catch (err) {
      console.warn('[useWallet] Backend load error:', err);
      setBalanceData({
        address: activeAddress,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false,
      });
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, [activeAddress]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handleClaimWelcome = async () => {
    try {
      setClaiming(true);
      setMessage(null);
      const token = await getAccessToken();
      const res = await sparksRepository.claimWelcome(activeAddress, token);

      if (!res.success) {
        setMessage(res.error || 'Failed to claim welcome Sparks');
        return false;
      }

      setBalanceData((prev) =>
        prev ? { ...prev, balance: res.newBalance, welcomeClaimed: true } : null
      );
      await loadWallet();
      setMessage('Successfully claimed 50 Welcome Sparks! ⚡️');
      return true;
    } catch (err: any) {
      setMessage(err?.message || 'Failed to claim welcome gift');
      return false;
    } finally {
      setClaiming(false);
    }
  };

  const handleSendTip = async (params: Omit<TipParams, 'fromAddress'>) => {
    try {
      const token = await getAccessToken();
      const res = await sparksRepository.tipCreator(
        {
          fromAddress: activeAddress,
          ...params,
        },
        token
      );

      if (!res.success) {
        setMessage(res.error || 'Failed to send tip');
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
      setMessage(err?.message || 'Failed to send tip');
      return false;
    }
  };

  return {
    balanceData,
    transactions,
    loading,
    claiming,
    message,
    claimWelcome: handleClaimWelcome,
    sendTip: handleSendTip,
    clearMessage: () => setMessage(null),
    reloadWallet: loadWallet,
  };
}
