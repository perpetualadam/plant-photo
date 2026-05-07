type CacheEntry<T> = { value: T; expires: number };

const store = new Map<string, CacheEntry<unknown>>();
const MAX = 300;

export function getCached<T>(key: string): T | undefined {
  const row = store.get(key);
  if (!row) return undefined;
  if (Date.now() > row.expires) {
    store.delete(key);
    return undefined;
  }
  return row.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (store.size >= MAX) {
    const first = store.keys().next().value;
    if (first) store.delete(first);
  }
  store.set(key, { value, expires: Date.now() + ttlMs });
}
