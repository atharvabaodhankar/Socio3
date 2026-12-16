// mobile/src/services/sparksService.ts
// Real Sparks In-App Economy Service connecting to secured Socio3 Backend

import {
  SparksBalance,
  SparksTransaction,
  TopSupporter,
  TipResult,
  ClaimWelcomeResult,
} from '@/types/sparks';
import { apiClient } from './apiClient';

export interface TipParams {
  fromAddress: string;
  toAddress: string;
  amount: number;
  postId?: string;
  message?: string;
  fromName?: string;
  toName?: string;
}

/**
 * Validate standard Ethereum 40-character hex address
 */
export const isValidAddress = (addr: unknown): boolean =>
  typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr.trim());

// Lock to prevent duplicate in-flight tip submissions
const activeTipLocks = new Set<string>();

export const sparksService = {
  /**
   * Fetch current Sparks balance for a user from real backend ledger
   */
  async getBalance(userAddress: string): Promise<SparksBalance> {
    const cleanAddr = userAddress.toLowerCase().trim();
    if (!isValidAddress(cleanAddr)) {
      return {
        address: cleanAddr,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false,
      };
    }

    try {
      const res = await apiClient.get<SparksBalance>(`/api/sparks/balance/${cleanAddr}`);
      if (res.ok && res.data) {
        return {
          address: cleanAddr,
          balance: Number(res.data.balance || 0),
          totalEarned: Number(res.data.totalEarned || 0),
          totalSpent: Number(res.data.totalSpent || 0),
          welcomeClaimed: Boolean(res.data.welcomeClaimed),
        };
      }
      throw new Error(res.error?.message || 'Failed to fetch balance');
    } catch (err) {
      console.warn('[SparksService] getBalance fallback to default state:', err);
      return {
        address: cleanAddr,
        balance: 0,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: false,
      };
    }
  },

  /**
   * Claim 50 Free Welcome Sparks (Protected endpoint requiring verified Privy auth token)
   */
  async claimWelcome(
    userAddress: string,
    authToken?: string | null
  ): Promise<ClaimWelcomeResult> {
    const cleanAddr = userAddress.toLowerCase().trim();
    if (!isValidAddress(cleanAddr)) {
      return {
        success: false,
        newBalance: 0,
        error: 'Invalid wallet address provided',
      };
    }

    try {
      const res = await apiClient.post(
        '/api/sparks/claim-welcome',
        { userAddress: cleanAddr },
        authToken ? { authToken } : undefined
      );

      if (!res.ok) {
        return {
          success: false,
          newBalance: 0,
          error: res.error?.message || 'Failed to claim welcome Sparks',
        };
      }

      return {
        success: true,
        newBalance: Number(res.data?.balance || 50),
        welcomeAmount: Number(res.data?.welcomeAmount || 50),
      };
    } catch (err: any) {
      console.warn('[SparksService] claimWelcome error:', err);
      return {
        success: false,
        newBalance: 0,
        error: err.message || 'Network error claiming welcome gift',
      };
    }
  },

  /**
   * Tip creator with Sparks (Off-chain instant micro-transaction with zero gas)
   * Enforces address validation, non-self tipping, positive amount, and in-flight deduplication.
   */
  async tipCreator(
    params: TipParams,
    authToken?: string | null
  ): Promise<TipResult> {
    const fromAddr = params.fromAddress.toLowerCase().trim();
    const toAddr = params.toAddress.toLowerCase().trim();
    const amount = parseInt(String(params.amount), 10);

    // Validation 1: Address formats
    if (!isValidAddress(fromAddr)) {
      return { success: false, error: 'Invalid sender wallet address' };
    }
    if (!isValidAddress(toAddr)) {
      return { success: false, error: 'Invalid recipient wallet address' };
    }

    // Validation 2: Self-tipping check
    if (fromAddr === toAddr) {
      return { success: false, error: 'Cannot tip yourself' };
    }

    // Validation 3: Positive integer amount
    if (isNaN(amount) || amount <= 0) {
      return { success: false, error: 'Tip amount must be a positive number of Sparks' };
    }

    // Validation 4: In-flight deduplication lock
    const lockKey = `${fromAddr}-${toAddr}-${amount}-${params.postId || 'direct'}`;
    if (activeTipLocks.has(lockKey)) {
      return {
        success: false,
        error: 'A tip transaction is already in progress. Please wait a moment.',
      };
    }

    activeTipLocks.add(lockKey);

    try {
      const res = await apiClient.post(
        '/api/sparks/tip',
        {
          fromAddress: fromAddr,
          toAddress: toAddr,
          amount,
          postId: params.postId || null,
          message: params.message || '',
          fromName: params.fromName || '',
          toName: params.toName || '',
        },
        authToken ? { authToken } : undefined
      );

      if (!res.ok) {
        return {
          success: false,
          error: res.error?.message || 'Tip transaction rejected by backend',
        };
      }

      return {
        success: true,
        senderBalance: res.data?.senderBalance,
        receiverBalance: res.data?.receiverBalance,
        tipAmount: res.data?.tipAmount || amount,
        txId: res.data?.txId,
      };
    } catch (err: any) {
      console.warn('[SparksService] tipCreator error:', err);
      return {
        success: false,
        error: err.message || 'Failed to dispatch tip to backend',
      };
    } finally {
      activeTipLocks.delete(lockKey);
    }
  },

  /**
   * Fetch user's Sparks transaction ledger from real backend
   */
  async getTransactions(userAddress: string): Promise<SparksTransaction[]> {
    const cleanAddr = userAddress.toLowerCase().trim();
    if (!isValidAddress(cleanAddr)) return [];

    try {
      const res = await apiClient.get<any>(`/api/sparks/transactions/${cleanAddr}`);
      if (!res.ok || !res.data) return [];

      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.transactions)
        ? res.data.transactions
        : [];

      return rawList.map((tx: any) => {
        let type: SparksTransaction['type'] = 'tip';
        if (tx.type === 'welcome_gift' || tx.type === 'welcome') {
          type = 'welcome';
        } else if (tx.type === 'withdrawal') {
          type = 'withdrawal';
        } else if (
          tx.type === 'payu_purchase' ||
          tx.type === 'payu_upi' ||
          tx.type === 'payu_sandbox_simulation' ||
          tx.type === 'withdrawal_refund' ||
          tx.type === 'credit'
        ) {
          type = 'credit';
        }

        const rawTime = tx.timestamp;
        const timestamp = rawTime
          ? typeof rawTime === 'string'
            ? isNaN(Number(rawTime))
              ? new Date(rawTime).getTime()
              : Number(rawTime)
            : Number(rawTime)
          : Date.now();

        return {
          id: tx.txnid || tx.id || `tx_${Math.random().toString(36).substring(2, 9)}`,
          type,
          amount: Math.abs(Number(tx.sparksAmount ?? tx.amount ?? 0)),
          fromAddress: tx.fromAddress,
          toAddress: tx.toAddress,
          timestamp,
          status:
            tx.status === 'success' || tx.status === 'refunded'
              ? 'completed'
              : tx.status === 'processing' || tx.status === 'pending_review'
                ? 'pending'
                : tx.status || 'completed',
          message: tx.message || '',
          description: tx.description || '',
          fromName: tx.fromName || '',
          toName: tx.toName || '',
          postId: tx.postId || '',
        };
      });
    } catch (err) {
      console.warn('[SparksService] getTransactions error:', err);
      return [];
    }
  },

  /**
   * Fetch top supporters leaderboard for a creator from backend
   */
  async getTopSupporters(creatorAddress: string): Promise<TopSupporter[]> {
    const cleanAddr = creatorAddress.toLowerCase().trim();
    if (!isValidAddress(cleanAddr)) return [];

    try {
      const res = await apiClient.get<any>(`/api/sparks/top-supporters/${cleanAddr}`);
      if (res.ok && res.data) {
        const supporters = res.data.supporters || res.data.topSupporters || [];
        return supporters.map((s: any, idx: number) => ({
          address: s.address || '',
          name: s.name || `${s.address?.slice(0, 6)}...${s.address?.slice(-4)}`,
          totalSparks: Number(s.totalSparks || 0),
          tipCount: Number(s.tipCount || 0),
          lastTippedAt: Number(s.lastTippedAt || 0),
          rank: Number(s.rank || idx + 1),
          tier: s.tier || 'Patron',
          rankLabel: s.rankLabel || `#${idx + 1}`,
        }));
      }
      return [];
    } catch (err) {
      console.warn('[SparksService] getTopSupporters error:', err);
      return [];
    }
  },

  /**
   * Safety restriction: Withdrawals are explicitly disabled on mobile v1
   */
  async withdrawSparks(): Promise<{ success: boolean; error: string }> {
    return {
      success: false,
      error: 'Sparks withdrawals are disabled on mobile v1 per project constraints.',
    };
  },
};
