// frontend/src/utils/smartAccount.js
// Initializes ERC-4337 smart account from a Privy embedded wallet signer.
//
// RULES:
// - Pass paymaster: pimlicoClient DIRECTLY — never write custom stub/data functions
// - Use writeContract() for contract calls — NEVER sendTransaction() (erases calldata)
// - Always null-check smartAccountClient before calling it
// - This file is pure setup — no React, no hooks

import { createPublicClient, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { toSimpleSmartAccount } from 'permissionless/accounts';
import { createSmartAccountClient } from 'permissionless';
import { createPimlicoClient } from 'permissionless/clients/pimlico';

const ENTRY_POINT_ADDRESS = '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789';
const PIMLICO_URL = `https://api.pimlico.io/v2/80002/rpc?apikey=${import.meta.env.VITE_PIMLICO_API_KEY}`;
const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://rpc-amoy.polygon.technology';

export const initSmartAccount = async (viemAccount) => {
  const publicClient = createPublicClient({
    chain: polygonAmoy,
    transport: http(RPC_URL),
  });

  // Step 1: Convert Privy EOA to ERC-4337 Simple Smart Account
  const simpleAccount = await toSimpleSmartAccount({
    client: publicClient,
    owner: viemAccount,
    entryPoint: { address: ENTRY_POINT_ADDRESS, version: '0.6' },
  });

  // Step 2: Create Pimlico client (bundler + paymaster in one)
  const pimlicoClient = createPimlicoClient({
    transport: http(PIMLICO_URL),
    entryPoint: { address: ENTRY_POINT_ADDRESS, version: '0.6' },
  });

  // Step 3: Create Smart Account Client
  // CRITICAL: pass pimlicoClient directly as paymaster — do NOT write custom stub functions
  const smartAccountClient = createSmartAccountClient({
    account: simpleAccount,
    chain: polygonAmoy,
    bundlerTransport: http(PIMLICO_URL),
    paymaster: pimlicoClient,            // ← pass client directly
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
