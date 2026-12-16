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
  PRIVY_APP_ID: process.env.EXPO_PUBLIC_PRIVY_APP_ID || 'cmwc543ed000l0gjjfb34g5nk',
  PRIVY_CLIENT_ID: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID || 'client-WY6fieY1n8vtsf1Pku8Xmp1LHXQEJXxSd2qTtSsDR3XqG',
  PIMLICO_API_KEY: process.env.EXPO_PUBLIC_PIMLICO_API_KEY || 'pim_VDzUKmM9PgZ8Cq8SfaXNMx',
  ENTRY_POINT_ADDRESS: '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789',

  // Dedicated Socio3 Pinata IPFS Gateway for High-Speed Media Delivery
  PINATA_GATEWAY_URL: 'https://blue-high-amphibian-117.mypinata.cloud/ipfs',
  PINATA_GATEWAY_TOKEN: 'dELl2KKqNF5XC30rmkxXka-P7EDPbafV54ciiGBsTlddhP05_R-hUoe_fEMqNwRk',
  PUBLIC_IPFS_GATEWAY: 'https://ipfs.io/ipfs',

  // Firebase Configuration for Comments & Real-time Features
  FIREBASE: {
    API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBhTfa32_Yx8bv78TtkBh58SrY8Dl2KIEw',
    AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'socio3-3c5a3.firebaseapp.com',
    PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'socio3-3c5a3',
    STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'socio3-3c5a3.firebasestorage.app',
    MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '668848911595',
    APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:668848911595:web:628bfde51632c32c68faae',
    MEASUREMENT_ID: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-73F08THNBC',
  },
};
