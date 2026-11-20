/**
 * Polygon Amoy Network & Public Client Reference
 */

import { createPublicClient, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { CONTRACT_ADDRESSES, ENTRYPOINT_V06_ADDRESS } from '@/constants/contracts';
import { ENV } from '@/config/env';

export const publicClient = createPublicClient({
  chain: polygonAmoy,
  transport: http(ENV.RPC_URL),
});

export const AMOY_CHAIN_CONFIG = {
  id: ENV.CHAIN_ID,
  name: ENV.CHAIN_NAME,
  rpcUrl: ENV.RPC_URL,
  blockExplorer: ENV.BLOCK_EXPLORER,
  entryPoint: ENTRYPOINT_V06_ADDRESS,
  contracts: CONTRACT_ADDRESSES,
} as const;
