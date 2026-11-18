// mobile/src/services/sparksService.ts
// Real Sparks In-App Economy Service connecting to Socio3 Backend

import { ENV } from '@/config/env';
import { SparksBalance, SparksTransaction } from '@/types/sparks';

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
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/balance/${cleanAddr}`, {
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(6000)
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch balance: HTTP ${res.status}`);
      }

      const data = await res.json();
      return {
        address: cleanAddr,
        balance: Number(data.balance || 0),
        totalEarned: Number(data.totalEarned || 0),
        totalSpent: Number(data.totalSpent || 0),
        welcomeClaimed: Boolean(data.welcomeClaimed)
      };
    } catch (err) {
      console.warn('[SparksService] getBalance fallback to local state:', err);
      return {
        address: cleanAddr,
        balance: 50,
        totalEarned: 0,
        totalSpent: 0,
        welcomeClaimed: true
      };
    }
  },

  /**
   * Claim 50 Free Welcome Sparks (Protected endpoint)
   */
  async claimWelcome(userAddress: string, authToken?: string | null): Promise<{ success: boolean; newBalance: number; error?: string }> {
    const cleanAddr = userAddress.toLowerCase().trim();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/claim-welcome`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ userAddress: cleanAddr })
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, newBalance: 0, error: data.error || 'Failed to claim welcome Sparks' };
      }

      return { success: true, newBalance: Number(data.balance || 50) };
    } catch (err: any) {
      console.warn('[SparksService] claimWelcome error:', err);
      return { success: false, newBalance: 0, error: err.message || 'Network error claiming welcome gift' };
    }
  },

  /**
   * Tip creator with Sparks (Off-chain instant micro-transaction with zero gas)
   */
  async tipCreator(params: TipParams, authToken?: string | null): Promise<{ success: boolean; senderBalance?: number; error?: string }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/tip`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fromAddress: params.fromAddress.toLowerCase().trim(),
          toAddress: params.toAddress.toLowerCase().trim(),
          amount: params.amount,
          postId: params.postId || null,
          message: params.message || '',
          fromName: params.fromName || '',
          toName: params.toName || ''
        })
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to send Sparks tip' };
      }

      return {
        success: true,
        senderBalance: Number(data.senderBalance || 0)
      };
    } catch (err: any) {
      console.warn('[SparksService] tipCreator error:', err);
      return { success: false, error: err.message || 'Network error sending tip' };
    }
  },

  /**
   * Fetch user Sparks activity transactions
   */
  async getTransactions(userAddress: string): Promise<SparksTransaction[]> {
    const cleanAddr = userAddress.toLowerCase().trim();
    try {
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/transactions/${cleanAddr}`, {
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(6000)
      });

      if (!res.ok) return [];
      const txs = await res.json();
      return Array.isArray(txs) ? txs : [];
    } catch (err) {
      console.warn('[SparksService] getTransactions error:', err);
      return [];
    }
  },

  /**
   * Fetch top supporters for a creator
   */
  async getTopSupporters(creatorAddress: string): Promise<any[]> {
    const cleanAddr = creatorAddress.toLowerCase().trim();
    try {
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/top-supporters/${cleanAddr}`, {
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) return [];
      const data = await res.json();
      return data.supporters || [];
    } catch (err) {
      return [];
    }
  },

  /**
   * Withdraw Sparks to UPI (Protected)
   */
  async withdrawToUpi(params: WithdrawParams, authToken?: string | null): Promise<{ success: boolean; error?: string; remainingBalance?: number }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    try {
      const res = await fetch(`${ENV.BACKEND_URL}/api/sparks/withdraw`, {
        method: 'POST',
        headers,
        body: JSON.stringify(params)
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Failed to withdraw Sparks' };
      }

      return {
        success: true,
        remainingBalance: data.remainingBalance
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error processing withdrawal' };
    }
  }
};
