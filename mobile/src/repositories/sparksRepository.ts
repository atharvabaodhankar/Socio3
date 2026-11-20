// mobile/src/repositories/sparksRepository.ts
// Sparks Repository Interface & Implementation

import { SparksBalance, SparksTransaction } from '@/types/sparks';
import { sparksService, TipParams, WithdrawParams } from '@/services/sparksService';

export interface ISparksRepository {
  getBalance(userAddress: string): Promise<SparksBalance>;
  claimWelcome(userAddress: string, authToken?: string | null): Promise<{ success: boolean; newBalance: number; error?: string }>;
  tipCreator(params: TipParams, authToken?: string | null): Promise<{ success: boolean; senderBalance?: number; error?: string }>;
  getTransactions(userAddress: string): Promise<SparksTransaction[]>;
  getTopSupporters(creatorAddress: string): Promise<any[]>;
  withdraw(params: WithdrawParams, authToken?: string | null): Promise<{ success: boolean; payoutId?: string; error?: string }>;
}

export class SparksRepository implements ISparksRepository {
  async getBalance(userAddress: string): Promise<SparksBalance> {
    return sparksService.getBalance(userAddress);
  }

  async claimWelcome(
    userAddress: string,
    authToken?: string | null
  ): Promise<{ success: boolean; newBalance: number; error?: string }> {
    return sparksService.claimWelcome(userAddress, authToken);
  }

  async tipCreator(
    params: TipParams,
    authToken?: string | null
  ): Promise<{ success: boolean; senderBalance?: number; error?: string }> {
    return sparksService.tipCreator(params, authToken);
  }

  async getTransactions(userAddress: string): Promise<SparksTransaction[]> {
    return sparksService.getTransactions(userAddress);
  }

  async getTopSupporters(creatorAddress: string): Promise<any[]> {
    return sparksService.getTopSupporters(creatorAddress);
  }

  async withdraw(
    params: WithdrawParams,
    authToken?: string | null
  ): Promise<{ success: boolean; payoutId?: string; error?: string }> {
    return sparksService.withdrawSparks(params, authToken);
  }
}

export const sparksRepository = new SparksRepository();

