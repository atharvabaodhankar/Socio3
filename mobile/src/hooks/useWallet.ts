import { useState, useEffect, useCallback } from 'react';
import { SparksBalance, SparksTransaction } from '@/types/sparks';
import { mockWalletService } from '@/services/mock/mockWalletService';

export function useWallet() {
  const [balanceData, setBalanceData] = useState<SparksBalance | null>(null);
  const [transactions, setTransactions] = useState<SparksTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    try {
      setLoading(true);
      const [bal, txs] = await Promise.all([
        mockWalletService.getSparksBalance(),
        mockWalletService.getSparksTransactions(),
      ]);
      setBalanceData(bal);
      setTransactions(txs);
    } catch (err) {
      console.warn('Wallet load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handleClaimWelcome = async () => {
    try {
      setClaiming(true);
      setMessage(null);
      const res = await mockWalletService.claimWelcomeSparks();
      setBalanceData((prev) =>
        prev ? { ...prev, balance: res.newBalance, welcomeClaimed: true } : null
      );
      const txs = await mockWalletService.getSparksTransactions();
      setTransactions(txs);
      setMessage('Successfully claimed 50 Welcome Sparks!');
      return true;
    } catch (err: any) {
      setMessage(err?.message || 'Failed to claim welcome gift');
      return false;
    } finally {
      setClaiming(false);
    }
  };

  return {
    balanceData,
    transactions,
    loading,
    claiming,
    message,
    claimWelcome: handleClaimWelcome,
    clearMessage: () => setMessage(null),
    reloadWallet: loadWallet,
  };
}

