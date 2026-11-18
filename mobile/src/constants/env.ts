/**
 * Socio3 Mobile Environment Configuration
 *
 * NOTE: All values read through `process.env.EXPO_PUBLIC_*` are bundled
 * into the client JavaScript build and are PUBLIC.
 * Never import or store backend private keys or database credentials here.
 */

export const ENV = {
  // Privy Mobile Authentication
  PRIVY_APP_ID: process.env.EXPO_PUBLIC_PRIVY_APP_ID || '',
  PRIVY_CLIENT_ID: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID || '',

  // Backend API
  BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || 'https://socio3-backend.up.railway.app',

  // Polygon Amoy Testnet
  CHAIN_ID: Number(process.env.EXPO_PUBLIC_CHAIN_ID || 80002),
  CHAIN_NAME: process.env.EXPO_PUBLIC_CHAIN_NAME || 'Polygon Amoy',
  RPC_URL: process.env.EXPO_PUBLIC_RPC_URL || 'https://polygon-amoy.g.alchemy.com/v2/YH8ErTqInvcMQ4ZkvCzSMVXee0aAg8LG',
  BLOCK_EXPLORER: process.env.EXPO_PUBLIC_BLOCK_EXPLORER || 'https://amoy.polygonscan.com',

  // Pimlico Account Abstraction
  PIMLICO_API_KEY: process.env.EXPO_PUBLIC_PIMLICO_API_KEY || '',

  // The Graph Subgraph
  GRAPH_URL: process.env.EXPO_PUBLIC_GRAPH_URL || 'https://api.studio.thegraph.com/query/1745627/socio-3/0.0.2',

  // Firebase
  FIREBASE: {
    API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
    AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'socio3-3c5a3.firebaseapp.com',
    PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'socio3-3c5a3',
    STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'socio3-3c5a3.firebasestorage.app',
    MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
  },
} as const;

export const isPrivyConfigured = (): boolean => Boolean(ENV.PRIVY_APP_ID);
export const isPimlicoConfigured = (): boolean => Boolean(ENV.PIMLICO_API_KEY);

