// mobile/src/utils/smartAccount.ts
// Initializes ERC-4337 Smart Account from a Privy embedded wallet signer on Polygon Amoy.
// Reference: frontend/src/utils/smartAccount.js

import { createPublicClient, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { toSimpleSmartAccount } from 'permissionless/accounts';
import { createSmartAccountClient } from 'permissionless';
import { createPimlicoClient } from 'permissionless/clients/pimlico';
import { ENV } from '@/config/env';

export interface SmartAccountResult {
  smartAccountClient: any;
  smartAccountAddress: `0x${string}`;
  publicClient: any;
}

export const initSmartAccount = async (viemAccount: any): Promise<SmartAccountResult> => {
  const pimlicoUrl = `https://api.pimlico.io/v2/80002/rpc?apikey=${ENV.PIMLICO_API_KEY}`;
  const rpcUrl = ENV.RPC_URL || 'https://rpc-amoy.polygon.technology';

  const publicClient = createPublicClient({
    chain: polygonAmoy,
    transport: http(rpcUrl),
  });

  // Step 1: Convert Privy embedded wallet EOA to ERC-4337 Simple Smart Account
  const simpleAccount = await toSimpleSmartAccount({
    client: publicClient,
    owner: viemAccount,
    entryPoint: { address: ENV.ENTRY_POINT_ADDRESS as `0x${string}`, version: '0.6' },
  });

  // Step 2: Create Pimlico client (bundler + paymaster sponsorship)
  const pimlicoClient = createPimlicoClient({
    transport: http(pimlicoUrl),
    entryPoint: { address: ENV.ENTRY_POINT_ADDRESS as `0x${string}`, version: '0.6' },
  });

  // Step 3: Create Smart Account Client
  // CRITICAL: pass pimlicoClient directly as paymaster — do NOT write custom stub functions
  const smartAccountClient = createSmartAccountClient({
    account: simpleAccount,
    chain: polygonAmoy,
    bundlerTransport: http(pimlicoUrl),
    paymaster: pimlicoClient,
    userOperation: {
      estimateFeesPerGas: async () => (await pimlicoClient.getUserOperationGasPrice()).fast,
    },
  });

  return {
    smartAccountClient,
    smartAccountAddress: simpleAccount.address,
    publicClient,
  };
};
