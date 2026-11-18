/**
 * State Management / Store Foundation
 */

export interface AppState {
  isAuthenticated: boolean;
  userAddress: string | null;
  smartAccountAddress: string | null;
  sparksBalance: number;
}

export const initialAppState: AppState = {
  isAuthenticated: false,
  userAddress: null,
  smartAccountAddress: null,
  sparksBalance: 0,
};

