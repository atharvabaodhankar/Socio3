/**
 * ============================================================================
 * TEMPORARY MOCK WALLET & SPARKS SERVICE (PHASE 3)
 * ============================================================================
 */

import { SparksBalance, SparksTransaction } from '@/types/sparks';
import { MOCK_SPARKS_TRANSACTIONS } from './mockData';

class MockWalletService {
  private balance: number = 50; // Initial welcome balance
  private welcomeClaimed: boolean = true;
  private transactions: SparksTransaction[] = [...MOCK_SPARKS_TRANSACTIONS];

  async getSparksBalance(): Promise<SparksBalance> {
    await this.delay(200);
    return {
      address: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
      balance: this.balance,
      welcomeClaimed: this.welcomeClaimed,
    };
  }

  async getSparksTransactions(): Promise<SparksTransaction[]> {
    await this.delay(300);
    return [...this.transactions];
  }

  async claimWelcomeSparks(): Promise<{ success: boolean; newBalance: number }> {
    await this.delay(500);
    if (this.welcomeClaimed) {
      throw new Error('Welcome Sparks have already been claimed for this account.');
    }
    this.balance += 50;
    this.welcomeClaimed = true;
    this.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'welcome',
      amount: 50,
      timestamp: Date.now(),
      status: 'completed',
    });
    return { success: true, newBalance: this.balance };
  }

  async sendSparksTip(toAddress: string, amount: number): Promise<{ success: boolean; newBalance: number }> {
    await this.delay(450);
    if (this.balance < amount) {
      throw new Error(`Insufficient Sparks balance. You have ${this.balance} Sparks.`);
    }
    this.balance -= amount;
    this.transactions.unshift({
      id: `tx_${Date.now()}`,
      type: 'tip',
      amount: -amount,
      toAddress,
      fromAddress: '0x7593beA3aFEA055b66186cd4B9db6476D3F8aA6b',
      timestamp: Date.now(),
      status: 'completed',
    });
    return { success: true, newBalance: this.balance };
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const mockWalletService = new MockWalletService();

