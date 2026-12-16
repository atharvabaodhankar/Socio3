// backend/services/smartAccount.js
// Works out the ERC-4337 smart account address that the web and mobile apps use
// for a given owner wallet, so the backend can accept requests made "as" that
// smart account by its owner.
//
// The apps create a SimpleAccount (EntryPoint v0.6) with permissionless'
// toSimpleSmartAccount() and its defaults: factory 0x9406…6454, index 0.
// The factory's getAddress(owner, 0) returns the same counterfactual address,
// whether or not the account has been deployed yet.

import { createPublicClient, http, parseAbi, getAddress } from 'viem';
import { polygonAmoy } from 'viem/chains';

const SIMPLE_ACCOUNT_FACTORY_V06 = '0x9406Cc6185a346906296840746125a0E44976454';
const FACTORY_ABI = parseAbi(['function getAddress(address owner, uint256 salt) view returns (address)']);

const cache = new Map(); // owner (lowercase) -> smart account (lowercase); the mapping never changes
let publicClient = null;
let resolverOverride = null;

const getClient = () => {
  if (!publicClient) {
    const rpcUrl = process.env.RPC_URL || process.env.AMOY_RPC_URL || 'https://rpc-amoy.polygon.technology';
    publicClient = createPublicClient({ chain: polygonAmoy, transport: http(rpcUrl, { timeout: 8000 }) });
  }
  return publicClient;
};

/**
 * Smart account address (lowercase) owned by `ownerAddress`.
 * Throws if the chain can't be reached; callers decide how to fail.
 */
export const getSmartAccountAddress = async (ownerAddress) => {
  const owner = String(ownerAddress).toLowerCase();
  if (cache.has(owner)) return cache.get(owner);

  const derived = resolverOverride
    ? await resolverOverride(owner)
    : await getClient().readContract({
      address: SIMPLE_ACCOUNT_FACTORY_V06,
      abi: FACTORY_ABI,
      functionName: 'getAddress',
      args: [getAddress(owner), 0n]
    });

  const smartAccount = String(derived).toLowerCase();
  cache.set(owner, smartAccount);
  return smartAccount;
};

/** Test hook: replace the on-chain lookup (pass null to restore). */
export const setSmartAccountResolver = (fn) => {
  resolverOverride = fn;
  cache.clear();
};
