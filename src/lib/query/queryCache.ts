interface CacheEntry<T> {
  data: T;
  fetchedAtMs: number;
}

type Subscriber = () => void;

class ApiQueryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly subscribers = new Map<string, Set<Subscriber>>();

  getEntry<T>(key: string): CacheEntry<T> | null {
    const raw = this.store.get(key);
    return raw ? (raw as CacheEntry<T>) : null;
  }

  setEntry<T>(key: string, data: T): void {
    this.store.set(key, { data, fetchedAtMs: Date.now() });
    this.notify(key);
  }

  getInFlight<T>(key: string): Promise<T> | null {
    return (this.inFlight.get(key) as Promise<T> | undefined) ?? null;
  }

  setInFlight<T>(key: string, promise: Promise<T>): void {
    this.inFlight.set(key, promise);
  }

  clearInFlight(key: string): void {
    this.inFlight.delete(key);
  }

  subscribe(key: string, cb: Subscriber): () => void {
    let set = this.subscribers.get(key);
    if (!set) {
      set = new Set();
      this.subscribers.set(key, set);
    }
    set.add(cb);
    return () => {
      const s = this.subscribers.get(key);
      if (s) {
        s.delete(cb);
        if (s.size === 0) this.subscribers.delete(key);
      }
    };
  }

  invalidatePrefix(prefix: string): void {
    for (const key of [...this.store.keys()]) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        this.notify(key);
      }
    }
    for (const [key, subs] of this.subscribers.entries()) {
      if (key.startsWith(prefix)) {
        for (const cb of subs) cb();
      }
    }
  }

  private notify(key: string): void {
    const subs = this.subscribers.get(key);
    if (!subs) return;
    for (const cb of subs) cb();
  }
}

export const queryCache = new ApiQueryCache();

export function invalidateQueryCache(prefix: string): void {
  queryCache.invalidatePrefix(prefix);
}
