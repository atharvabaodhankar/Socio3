// mobile/src/config/env.ts
// Centralized Environment & Network Configuration for Socio3 Mobile

export const ENV = {
  // Backend API URL (Default to local Railway proxy or local dev URL)
  BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3001',

  // The Graph Studio Subgraph for Socio3 on Polygon Amoy
  GRAPH_URL: process.env.EXPO_PUBLIC_GRAPH_URL || 'https://api.studio.thegraph.com/query/1745627/socio-3/0.0.2',

  // Polygon Amoy Testnet (Chain ID: 80002)
  CHAIN_ID: 80002,
  CHAIN_NAME: 'Polygon Amoy',
  RPC_URL: process.env.EXPO_PUBLIC_RPC_URL || 'https://rpc-amoy.polygon.technology',
  BLOCK_EXPLORER: 'https://amoy.polygonscan.com',

  // Web3 & Account Abstraction Configuration
  PRIVY_APP_ID: process.env.EXPO_PUBLIC_PRIVY_APP_ID || 'cmprvszth00n30ci9rpfd42oa',
  PIMLICO_API_KEY: process.env.EXPO_PUBLIC_PIMLICO_API_KEY || 'pim_VDzUKmM9PgZ8Cq8SfaXNMx',
  ENTRY_POINT_ADDRESS: '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789',

  // Pinata Public IPFS Gateway fallback
  PINATA_GATEWAY_URL: process.env.EXPO_PUBLIC_PINATA_GATEWAY_URL || 'https://gateway.pinata.cloud',
};
