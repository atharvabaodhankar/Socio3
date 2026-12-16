// mobile/src/hooks/useSparksBalance.ts
// One shared Sparks balance per address, so the header pill, the wallet and the
// tip sheet always show the same number and only one request runs at a time.

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { sparksRepository } from '@/repositories/sparksRepository';
import { SparksBalance } from '@/types/sparks';

type Listener = (balance: SparksBalance | null) => void;

const FRESH_MS = 5000;

const cache = new Map<string, { value: SparksBalance; at: number }>();
const inflight = new Map<string, Promise<SparksBalance | null>>();
const listeners = new Map<string, Set<Listener>>();

const keyOf = (address?: string | null) => (address || '').toLowerCase().trim();

function emit(key: string) {
  const value = cache.get(key)?.value || null;
  listeners.get(key)?.forEach((listener) => listener(value));
}

/** Fetch the balance (deduped, cached for a few seconds unless force is set). */
export async function refreshSparksBalance(
  address?: string | null,
  { force = false }: { force?: boolean } = {}
): Promise<SparksBalance | null> {
  const key = keyOf(address);
  if (!key) return null;

  const cached = cache.get(key);
  if (!force && cached && Date.now() - cached.at < FRESH_MS) return cached.value;

  const running = inflight.get(key);
  if (running) return running;

  const request = sparksRepository
    .getBalance(key)
    .then((value) => {
      cache.set(key, { value, at: Date.now() });
      emit(key);
      return value;
    })
    .catch(() => cached?.value || null)
    .finally(() => inflight.delete(key));

  inflight.set(key, request);
  return request;
}

/** Apply a balance the backend just returned (e.g. after a tip), without a refetch. */
export function setSparksBalance(address: string | null | undefined, balance: number) {
  const key = keyOf(address);
  if (!key) return;
  const prev = cache.get(key)?.value;
  cache.set(key, {
    value: {
      address: key,
      welcomeClaimed: prev?.welcomeClaimed ?? true,
      totalEarned: prev?.totalEarned,
      totalSpent: prev?.totalSpent,
      balance,
    },
    at: Date.now(),
  });
  emit(key);
}

/** Store a full balance fetched elsewhere (e.g. the wallet screen) so every view agrees. */
export function primeSparksBalance(address: string | null | undefined, value: SparksBalance) {
  const key = keyOf(address);
  if (!key) return;
  cache.set(key, { value: { ...value, address: key }, at: Date.now() });
  emit(key);
}

/** Live Sparks balance for an address; refreshes on mount and when the app returns to the foreground. */
export function useSparksBalance(address?: string | null) {
  const key = keyOf(address);
  const [balance, setBalance] = useState<SparksBalance | null>(
    () => (key ? cache.get(key)?.value || null : null)
  );

  useEffect(() => {
    if (!key) {
      setBalance(null);
      return;
    }

    setBalance(cache.get(key)?.value || null);
    let set = listeners.get(key);
    if (!set) {
      set = new Set();
      listeners.set(key, set);
    }
    set.add(setBalance);
    refreshSparksBalance(key);

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshSparksBalance(key);
    });

    return () => {
      sub.remove();
      const current = listeners.get(key);
      current?.delete(setBalance);
      if (current && current.size === 0) listeners.delete(key);
    };
  }, [key]);

  return {
    balance,
    refresh: (force = true) => refreshSparksBalance(key, { force }),
  };
}
