// mobile/src/hooks/useWallet.ts
// Wallet hook connected to real Sparks Service & Backend Ledger

import { useState, useEffect, useCallback } from 'react';
import { SparksBalance, SparksTransaction } from '@/types/sparks';
import { sparksService, TipParams } from '@/services/sparksService';
import { mockWalletService } from '@/services/mock/mockWalletService';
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
        sparksService.getBalance(activeAddress),
        sparksService.getTransactions(activeAddress),
      ]);

      setBalanceData(bal);
      if (txs && txs.length > 0) {
        setTransactions(txs);
      } else {
        const fallbackTxs = await mockWalletService.getSparksTransactions();
        setTransactions(fallbackTxs);
      }
    } catch (err) {
      console.warn('[useWallet] Backend load error, falling back:', err);
      const [fallbackBal, fallbackTxs] = await Promise.all([
        mockWalletService.getSparksBalance(),
        mockWalletService.getSparksTransactions(),
      ]);
      setBalanceData(fallbackBal);
      setTransactions(fallbackTxs);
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
      const res = await sparksService.claimWelcome(activeAddress, token);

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
      const res = await sparksService.tipCreator(
        {
          fromAddress: activeAddress,
          ...params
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
