// Homes swiped away on the Home deck, so they don't come straight back. Kept
// on the device only (module store + useSyncExternalStore, like lib/favourites).
//
// SecureStore values should stay under ~2KB, so the ids are split over a few
// keys. Past the limit the oldest are forgotten and get a second chance.
import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

const KEY = "pl_passed_v1_";
const PER_KEY = 45;
const KEYS = 5;
const MAX = PER_KEY * KEYS;

type Passed = { ids: ReadonlySet<string>; ready: boolean };

let order: string[] = []; // oldest first
let state: Passed = { ids: new Set(), ready: false };
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function publish(ready = state.ready) {
  state = { ids: new Set(order), ready };
  listeners.forEach((l) => l());
}

function persist() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    for (let i = 0; i < KEYS; i++) {
      const part = order.slice(i * PER_KEY, (i + 1) * PER_KEY);
      SecureStore.setItemAsync(KEY + i, JSON.stringify(part)).catch(() => {});
    }
  }, 400);
}

(async () => {
  try {
    const parts = await Promise.all(
      Array.from({ length: KEYS }, (_, i) => SecureStore.getItemAsync(KEY + i)),
    );
    const stored = parts.flatMap((raw) => (raw ? (JSON.parse(raw) as string[]) : []));
    order = [...new Set([...stored, ...order])];
  } catch {
    /* storage unavailable — remember for this session only */
  }
  publish(true);
})();

export function passHome(id: string) {
  order = [...order.filter((x) => x !== id), id].slice(-MAX);
  publish();
  persist();
}

export function unpassHome(id: string) {
  order = order.filter((x) => x !== id);
  publish();
  persist();
}

export function clearPassed() {
  order = [];
  publish();
  persist();
}

export function usePassed(): Passed {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
