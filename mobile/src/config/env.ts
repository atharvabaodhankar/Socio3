// mobile/src/config/env.ts
// Centralized Environment & Network Configuration for Socio3 Mobile

export const ENV = {
  // Production live deployed backend URL
  BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || 'https://backend.socio3.app',

  // The Graph Studio Subgraph for Socio3 on Polygon Amoy
  GRAPH_URL: process.env.EXPO_PUBLIC_GRAPH_URL || 'https://api.studio.thegraph.com/query/1745627/socio-3/0.0.2',

  // Polygon Amoy Testnet (Chain ID: 80002)
  CHAIN_ID: 80002,
  CHAIN_NAME: 'Polygon Amoy',
  RPC_URL: process.env.EXPO_PUBLIC_RPC_URL || 'https://polygon-amoy.g.alchemy.com/v2/YH8ErTqInvcMQ4ZkvCzSMVXee0aAg8LG',
  BLOCK_EXPLORER: 'https://amoy.polygonscan.com',

  // Web3 & Account Abstraction Configuration
  PRIVY_APP_ID: process.env.EXPO_PUBLIC_PRIVY_APP_ID || 'cmprvszth00n30ci9rpfd42oa',
  PRIVY_CLIENT_ID: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID || '',
  PIMLICO_API_KEY: process.env.EXPO_PUBLIC_PIMLICO_API_KEY || 'pim_VDzUKmM9PgZ8Cq8SfaXNMx',
  ENTRY_POINT_ADDRESS: '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789',

  // Dedicated Socio3 Pinata IPFS Gateway for High-Speed Media Delivery
  PINATA_API_KEY: process.env.EXPO_PUBLIC_PINATA_API_KEY || 'b28a190949402d5e2a3a',
  PINATA_API_SECRET: process.env.EXPO_PUBLIC_PINATA_API_SECRET || 'f2e6548e865aea749e3ef1c1de41eab61fd3993bdb1391112ee42fa724968832',
  PINATA_GATEWAY_URL: 'https://blue-high-amphibian-117.mypinata.cloud/ipfs',
  PINATA_GATEWAY_TOKEN: 'dELl2KKqNF5XC30rmkxXka-P7EDPbafV54ciiGBsTlddhP05_R-hUoe_fEMqNwRk',
  PUBLIC_IPFS_GATEWAY: 'https://ipfs.io/ipfs',
};
