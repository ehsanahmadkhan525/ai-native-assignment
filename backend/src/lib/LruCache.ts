/**
 * A generic in-memory cache with two eviction strategies working together:
 *
 *   1. LRU (Least Recently Used): the cache holds at most `maxSize` entries.
 *      When it's full and a new key arrives, we drop the entry that was used
 *      least recently.
 *   2. TTL (Time To Live): every entry also expires `ttlMs` after it was written,
 *      so we never serve very stale data even if the cache isn't full.
 *
 * The implementation leans on a key property of JavaScript's `Map`: it iterates
 * keys in INSERTION order. So:
 *   - "mark as most-recently-used" = delete the key and re-insert it (moves it to
 *     the end of the iteration order).
 *   - "least-recently-used entry"  = the FIRST key the Map yields.
 *
 * It also tracks hit/miss statistics and can run a background sweeper that
 * proactively removes expired entries.
 */

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  maxSize: number;
}

interface Entry<V> {
  value: V;
  /** Epoch milliseconds after which this entry is considered stale. */
  expiresAt: number;
}

export class LruCache<K, V> {
  private readonly store = new Map<K, Entry<V>>();
  private hits = 0;
  private misses = 0;
  private sweeper: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly maxSize: number,
    private readonly ttlMs: number,
  ) {}

  /**
   * Look up a key. Returns the value on a fresh hit, or `undefined` on a miss
   * (key absent OR expired). Counts hits/misses and refreshes recency on a hit.
   */
  get(key: K): V | undefined {
    const entry = this.store.get(key);

    if (!entry) {
      this.misses++;
      return undefined;
    }

    // Expired? Treat it as a miss and evict it.
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      this.misses++;
      return undefined;
    }

    // Fresh hit: re-insert to mark this key as most-recently-used.
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value;
  }

  /** Insert/overwrite a value, evicting the least-recently-used entry if full. */
  set(key: K, value: V): void {
    // If the key already exists, delete first so re-insertion updates its order.
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      // At capacity: evict the least-recently-used entry (the first key).
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  /** True only if the key exists AND is still fresh. Does not affect stats. */
  has(key: K): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  /** Remove a single entry. Returns whether something was deleted. */
  delete(key: K): boolean {
    return this.store.delete(key);
  }

  /** Empty the cache. Stats (hits/misses) are preserved. */
  clear(): void {
    this.store.clear();
  }

  /** Snapshot of cache statistics. */
  stats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.store.size,
      maxSize: this.maxSize,
    };
  }

  /** Delete every entry whose TTL has elapsed. Returns how many were removed. */
  sweepExpired(): number {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this.store) {
      if (entry.expiresAt <= now) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }

  /**
   * Start a background task that sweeps expired entries every `intervalMs`.
   * `.unref()` lets the Node process exit even if this timer is still pending
   * (important so tests and `Ctrl-C` don't hang).
   */
  startSweeper(intervalMs: number): void {
    if (this.sweeper) return; // already running
    this.sweeper = setInterval(() => this.sweepExpired(), intervalMs);
    this.sweeper.unref();
  }

  /** Stop the background sweeper (used in teardown/tests). */
  stopSweeper(): void {
    if (this.sweeper) {
      clearInterval(this.sweeper);
      this.sweeper = null;
    }
  }
}
