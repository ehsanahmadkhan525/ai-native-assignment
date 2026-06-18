import type { NextFunction, Request, Response } from "express";

/** A single limit: at most `limit` requests within `windowMs`. */
export interface RateWindow {
  limit: number;
  windowMs: number;
}

export interface RateDecision {
  allowed: boolean;
  /** When blocked, how long (ms) until a slot frees up. */
  retryAfterMs: number;
}

/**
 * Sliding-window-log rate limiter supporting MULTIPLE windows at once.
 *
 * Per the assignment we enforce two windows together:
 *   - burst:     5 requests / 10 seconds
 *   - sustained: 10 requests / 60 seconds
 * A request is allowed only if it satisfies EVERY window.
 *
 * We keep a list of recent timestamps per client key (IP). Blocked requests are
 * NOT recorded, so a client that backs off recovers on its own.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxWindowMs: number;

  constructor(private readonly windows: RateWindow[]) {
    this.maxWindowMs = Math.max(...windows.map((w) => w.windowMs));
  }

  /** Decide whether a request from `key` is allowed right now. */
  check(key: string, now: number = Date.now()): RateDecision {
    // Keep only timestamps still relevant to the largest window.
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.maxWindowMs);

    for (const w of this.windows) {
      const inWindow = recent.filter((t) => now - t < w.windowMs);
      if (inWindow.length >= w.limit) {
        // Oldest request in this window frees a slot once it ages out.
        const oldest = inWindow[0];
        this.hits.set(key, recent); // persist the pruned list
        return { allowed: false, retryAfterMs: w.windowMs - (now - oldest) };
      }
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }

  /** Forget all recorded history (used in tests). */
  reset(): void {
    this.hits.clear();
  }
}

/**
 * Express middleware factory. Uses the client IP as the rate-limit key and
 * responds with 429 + a `Retry-After` header when a limit is exceeded.
 */
export function rateLimit(limiter: RateLimiter) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ?? "unknown";
    const decision = limiter.check(key);

    if (!decision.allowed) {
      const retryAfterSeconds = Math.ceil(decision.retryAfterMs / 1000);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: "Too many requests — rate limit exceeded. Please retry shortly.",
        retryAfterSeconds,
      });
      return;
    }

    next();
  };
}
