/**
 * Sparks Ledger, Tipping & In-App Economy Models
 */

export interface SparksBalance {
  address: string;
  balance: number;
  welcomeClaimed: boolean;
  totalEarned?: number;
  totalSpent?: number;
}

export interface SparksTransaction {
  id: string;
  type: 'tip' | 'welcome' | 'welcome_gift' | 'credit' | 'withdrawal' | 'payu_purchase';
  amount: number;
  fromAddress?: string;
  toAddress?: string;
  timestamp: number;
  status: 'completed' | 'success' | 'pending' | 'failed';
  message?: string;
  description?: string;
  fromName?: string;
  toName?: string;
  postId?: string;
}

export interface TopSupporter {
  address: string;
  name: string;
  totalSparks: number;
  tipCount: number;
  lastTippedAt: number;
  rank: number;
  tier: 'Gold' | 'Silver' | 'Bronze' | 'Patron' | string;
  rankLabel: string;
}

export interface TipResult {
  success: boolean;
  senderBalance?: number;
  receiverBalance?: number;
  tipAmount?: number;
  txId?: string;
  error?: string;
}

export interface ClaimWelcomeResult {
  success: boolean;
  newBalance: number;
  welcomeAmount?: number;
  error?: string;
}
