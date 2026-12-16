// mobile/index.ts
// CRITICAL: Polyfills MUST be imported first before any other imports
import '@privy-io/expo/polyfills';
import 'fast-text-encoding';
import 'react-native-get-random-values';
import '@ethersproject/shims';
import { Buffer } from 'buffer';

if (typeof (globalThis as any).Buffer === 'undefined') {
  (globalThis as any).Buffer = Buffer;
}

import 'expo-router/entry';
