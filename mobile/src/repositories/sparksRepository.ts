// mobile/src/repositories/sparksRepository.ts
// Sparks Repository Interface & Implementation

import {
  SparksBalance,
  SparksTransaction,
  TopSupporter,
  TipResult,
  ClaimWelcomeResult,
} from '@/types/sparks';
import { sparksService, TipParams } from '@/services/sparksService';

export interface ISparksRepository {
  getBalance(userAddress: string): Promise<SparksBalance>;
  claimWelcome(
    userAddress: string,
    authToken?: string | null
  ): Promise<ClaimWelcomeResult>;
  tipCreator(
    params: TipParams,
    authToken?: string | null
  ): Promise<TipResult>;
  getTransactions(userAddress: string): Promise<SparksTransaction[]>;
  getTopSupporters(creatorAddress: string): Promise<TopSupporter[]>;
  withdraw(): Promise<{ success: boolean; error: string }>;
}

export class SparksRepository implements ISparksRepository {
  async getBalance(userAddress: string): Promise<SparksBalance> {
    return sparksService.getBalance(userAddress);
  }

  async claimWelcome(
    userAddress: string,
    authToken?: string | null
  ): Promise<ClaimWelcomeResult> {
    return sparksService.claimWelcome(userAddress, authToken);
  }

  async tipCreator(
    params: TipParams,
    authToken?: string | null
  ): Promise<TipResult> {
    return sparksService.tipCreator(params, authToken);
  }

  async getTransactions(userAddress: string): Promise<SparksTransaction[]> {
    return sparksService.getTransactions(userAddress);
  }

  async getTopSupporters(creatorAddress: string): Promise<TopSupporter[]> {
    return sparksService.getTopSupporters(creatorAddress);
  }

  async withdraw(): Promise<{ success: boolean; error: string }> {
    return sparksService.withdrawSparks();
  }
}

export const sparksRepository = new SparksRepository();
