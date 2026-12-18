# Socio3 mobile

The Socio3 mobile app, built with Expo, React Native and TypeScript. It is a second client for the same system as the web app: the same contracts on Polygon Amoy, the same subgraph, the same backend and the same Firestore project. See the [root README](../README.md) for how the system works.

> This project is retired and no longer maintained.

## Layout

```
src/
├── app/            Screens (expo-router file-based routing): tabs, post detail, wallet
├── components/ui/  Shared UI components
├── context/        AuthContext: Privy login and the user's addresses
├── hooks/          Screen-level data hooks (useFeed, useProfile, useWallet, ...)
├── repositories/   What screens and hooks call; each one wraps one or more services
├── services/       Low-level clients: backend API, The Graph, Firestore, contracts, IPFS
├── config/         env.ts (EXPO_PUBLIC_* settings) and firebase.ts
├── constants/      contracts.ts: contract addresses and ABIs
├── theme/          Colours, typography, spacing
├── types/          Shared TypeScript types
└── utils/          Smart account setup, formatting helpers
```

`index.ts` loads the polyfills Privy and ethers need before anything else, then starts expo-router.

## Running

```bash
npm install
cp .env.example .env    # fill in the EXPO_PUBLIC_* values
npx expo start
```

`npx tsc --noEmit` type-checks the project. Build profiles for EAS are in `eas.json`. The Pimlico API key is not stored there; set `EXPO_PUBLIC_PIMLICO_API_KEY` (and `EXPO_PUBLIC_PINATA_GATEWAY_TOKEN`) as EAS environment variables or in a local `.env`.
