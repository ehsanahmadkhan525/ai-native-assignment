import { describe, expect, it } from "vitest";

import { RateLimiter } from "../src/lib/RateLimiter";

// burst: 5 / 10s, sustained: 10 / 60s
const windows = [
  { limit: 5, windowMs: 10_000 },
  { limit: 10, windowMs: 60_000 },
];

describe("RateLimiter", () => {
  it("allows up to the burst limit, then blocks", () => {
    const rl = new RateLimiter(windows);
    for (let i = 0; i < 5; i++) {
      expect(rl.check("ip", 1000).allowed).toBe(true);
    }
    expect(rl.check("ip", 1000).allowed).toBe(false); // 6th within 10s
  });

  it("recovers once the burst window slides past", () => {
    const rl = new RateLimiter(windows);
    for (let i = 0; i < 5; i++) rl.check("ip", 0);
    expect(rl.check("ip", 0).allowed).toBe(false);
    expect(rl.check("ip", 10_001).allowed).toBe(true); // 10s later, slot freed
  });

  it("enforces the sustained 10/60s limit even when bursts stay legal", () => {
    const rl = new RateLimiter(windows);
    for (let i = 0; i < 5; i++) expect(rl.check("ip", 0).allowed).toBe(true);
    for (let i = 0; i < 5; i++) expect(rl.check("ip", 11_000).allowed).toBe(true);
    // 11th request in the 60s window — burst window is clear, but sustained blocks.
    expect(rl.check("ip", 22_000).allowed).toBe(false);
  });

  it("tracks each client key independently", () => {
    const rl = new RateLimiter(windows);
    for (let i = 0; i < 5; i++) rl.check("a", 0);
    expect(rl.check("a", 0).allowed).toBe(false);
    expect(rl.check("b", 0).allowed).toBe(true);
  });
});
