// mobile/src/services/sparksService.ts
// Real Sparks In-App Economy Service connecting to Socio3 Backend

import { ENV } from '@/config/env';
import { SparksBalance, SparksTransaction } from '@/types/sparks';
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

export interface WithdrawParams {
  userAddress: string;
  sparksAmount: number;
  upiId: string;
  userName?: string;
}

export const sparksService = {
  /**
   * Fetch current Sparks balance for a user
   */
  async getBalance(userAddress: string): Promise<SparksBalance> {
    const cleanAddr = userAddress.toLowerCase().trim();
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
  ): Promise<{ success: boolean; newBalance: number; error?: string }> {
    const cleanAddr = userAddress.toLowerCase().trim();
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await apiClient.post(
        '/api/sparks/claim-welcome',
        { userAddress: cleanAddr },
        headers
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
   */
  async tipCreator(
    params: TipParams,
    authToken?: string | null
  ): Promise<{ success: boolean; senderBalance?: number; error?: string }> {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await apiClient.post(
        '/api/sparks/tip',
        {
          fromAddress: params.fromAddress.toLowerCase().trim(),
          toAddress: params.toAddress.toLowerCase().trim(),
          amount: params.amount,
          postId: params.postId || null,
          message: params.message || '',
          fromName: params.fromName || '',
          toName: params.toName || '',
        },
        headers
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
      };
    } catch (err: any) {
      console.warn('[SparksService] tipCreator error:', err);
      return {
        success: false,
        error: err.message || 'Failed to dispatch tip to backend',
      };
    }
  },

  /**
   * Fetch user's Sparks transaction ledger
   */
  async getTransactions(userAddress: string): Promise<SparksTransaction[]> {
    const cleanAddr = userAddress.toLowerCase().trim();
    try {
      const res = await apiClient.get<any>(`/api/sparks/transactions/${cleanAddr}`);
      if (res.ok && res.data?.transactions) {
        return res.data.transactions.map((tx: any) => ({
          id: tx.id || `tx_${Math.random()}`,
          type: tx.type,
          amount: Number(tx.amount || 0),
          fromAddress: tx.fromAddress,
          toAddress: tx.toAddress,
          timestamp: tx.timestamp ? new Date(tx.timestamp).getTime() : Date.now(),
          status: tx.status || 'completed',
        }));
      }
      return [];
    } catch (err) {
      console.warn('[SparksService] getTransactions error:', err);
      return [];
    }
  },

  /**
   * Fetch top supporters leaderboard for a creator
   */
  async getTopSupporters(creatorAddress: string) {
    const cleanAddr = creatorAddress.toLowerCase().trim();
    try {
      const res = await apiClient.get<any>(`/api/sparks/top-supporters/${cleanAddr}`);
      if (res.ok && res.data?.topSupporters) {
        return res.data.topSupporters;
      }
      return [];
    } catch (err) {
      console.warn('[SparksService] getTopSupporters error:', err);
      return [];
    }
  },

  /**
   * Withdraw Sparks balance to UPI (Option B)
   */
  async withdrawSparks(
    params: WithdrawParams,
    authToken?: string | null
  ): Promise<{ success: boolean; payoutId?: string; error?: string }> {
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await apiClient.post(
        '/api/sparks/withdraw',
        {
          userAddress: params.userAddress.toLowerCase().trim(),
          sparksAmount: params.sparksAmount,
          upiId: params.upiId.trim(),
          userName: params.userName || '',
        },
        headers
      );

      if (!res.ok) {
        return {
          success: false,
          error: res.error?.message || 'Withdrawal request failed',
        };
      }

      return {
        success: true,
        payoutId: res.data?.payoutId,
      };
    } catch (err: any) {
      console.warn('[SparksService] withdrawSparks error:', err);
      return {
        success: false,
        error: err.message || 'Network error processing withdrawal',
      };
    }
  },
};
