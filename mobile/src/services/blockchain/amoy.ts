/**
 * Polygon Amoy Network & Contract Reference
 */

import { CONTRACT_ADDRESSES, ENTRYPOINT_V06_ADDRESS } from '@/constants/contracts';
import { ENV } from '@/constants/env';

export const AMOY_CHAIN_CONFIG = {
  id: ENV.CHAIN_ID,
  name: ENV.CHAIN_NAME,
  rpcUrl: ENV.RPC_URL,
  blockExplorer: ENV.BLOCK_EXPLORER,
  entryPoint: ENTRYPOINT_V06_ADDRESS,
  contracts: CONTRACT_ADDRESSES,
} as const;

