import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LruCache } from "../src/lib/LruCache";

describe("LruCache", () => {
  // Fake timers let us control Date.now() so we can test the 60s TTL instantly.
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns a stored value as a hit and counts stats", () => {
    const cache = new LruCache<string, number>(10, 1000);
    expect(cache.get("a")).toBeUndefined(); // miss
    cache.set("a", 1);
    expect(cache.get("a")).toBe(1); // hit

    const stats = cache.stats();
    expect(stats.hits).toBe(1);
    expect(stats.misses).toBe(1);
    expect(stats.size).toBe(1);
  });

  it("expires entries after the TTL elapses", () => {
    const cache = new LruCache<string, number>(10, 60_000); // 60s TTL
    cache.set("a", 1);

    vi.advanceTimersByTime(59_000);
    expect(cache.get("a")).toBe(1); // still fresh

    vi.advanceTimersByTime(2_000); // now 61s old -> stale
    expect(cache.get("a")).toBeUndefined();
  });

  it("evicts the least-recently-used entry when full", () => {
    const cache = new LruCache<string, number>(2, 60_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3); // over capacity -> "a" (oldest) is evicted

    expect(cache.has("a")).toBe(false);
    expect(cache.has("b")).toBe(true);
    expect(cache.has("c")).toBe(true);
  });

  it("protects a recently-used entry from eviction", () => {
    const cache = new LruCache<string, number>(2, 60_000);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.get("a"); // touch "a" -> now "b" is least-recently-used
    cache.set("c", 3); // evicts "b", not "a"

    expect(cache.has("a")).toBe(true);
    expect(cache.has("b")).toBe(false);
    expect(cache.has("c")).toBe(true);
  });

  it("sweeps expired entries on demand", () => {
    const cache = new LruCache<string, number>(10, 10_000);
    cache.set("a", 1);
    cache.set("b", 2);

    vi.advanceTimersByTime(11_000); // both stale
    expect(cache.sweepExpired()).toBe(2);
    expect(cache.stats().size).toBe(0);
  });
});
