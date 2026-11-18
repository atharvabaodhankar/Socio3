/**
 * Sparks Ledger & Transaction Models
 */

export interface SparksBalance {
  address: string;
  balance: number;
  welcomeClaimed: boolean;
}

export interface SparksTransaction {
  id: string;
  type: 'tip' | 'welcome' | 'credit' | 'withdrawal';
  amount: number;
  fromAddress?: string;
  toAddress?: string;
  timestamp: number;
  status: 'completed' | 'pending' | 'failed';
}

