import { AsyncQueue } from "../lib/AsyncQueue";
import { LruCache } from "../lib/LruCache";

export interface User {
  id: number;
  name: string;
  email: string;
}

/** Result of a lookup: the user (or null if not found) and whether it was cached. */
export interface UserLookup {
  user: User | null;
  cached: boolean;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Owns the user "database", the cache, the async queue, and the single-flight
 * map. The route handlers talk only to this service.
 */
export class UserService {
  /** The mock "database". In real life this would be a SQL/NoSQL store. */
  private readonly db = new Map<number, User>([
    [1, { id: 1, name: "John Doe", email: "john@example.com" }],
    [2, { id: 2, name: "Jane Smith", email: "jane@example.com" }],
    [3, { id: 3, name: "Alice Johnson", email: "alice@example.com" }],
  ]);

  private nextId = 4;

  /**
   * In-flight requests, keyed by user id. If a fetch for an id is already
   * running, concurrent callers reuse its promise instead of starting another.
   * This is the "single-flight" pattern.
   */
  private readonly inFlight = new Map<number, Promise<User | null>>();

  constructor(
    private readonly cache: LruCache<number, User>,
    private readonly queue: AsyncQueue,
    /** Simulated database latency in milliseconds. */
    private readonly dbDelayMs = 200,
  ) {}

  /**
   * Fetch a user by id.
   *   1. Cache hit  -> return immediately.
   *   2. Cache miss -> reuse an in-flight fetch if one exists (single-flight),
   *      otherwise start one through the async queue.
   *   3. On success, populate the cache so future reads are instant.
   * Returns `{ user: null }` for an unknown id (the route turns that into a 404).
   */
  async getUser(id: number): Promise<UserLookup> {
    const cached = this.cache.get(id);
    if (cached !== undefined) {
      return { user: cached, cached: true };
    }

    // Miss: join an existing in-flight fetch, or start a new one.
    let fetch = this.inFlight.get(id);
    if (!fetch) {
      fetch = this.queue.add(() => this.fetchFromDb(id));
      this.inFlight.set(id, fetch);

      // Cache the result once (only the originating call sets these handlers up),
      // and always clear the in-flight entry when the fetch settles.
      fetch
        .then((user) => {
          if (user) this.cache.set(id, user);
        })
        .catch(() => {
          /* errors propagate to awaiting callers below */
        })
        .finally(() => this.inFlight.delete(id));
    }

    const user = await fetch;
    return { user, cached: false };
  }

  /** Simulates a slow database read. */
  private async fetchFromDb(id: number): Promise<User | null> {
    await sleep(this.dbDelayMs);
    return this.db.get(id) ?? null;
  }

  /** Create a new user, store it in the "database", and cache it. */
  createUser(input: { name: string; email: string }): User {
    const user: User = { id: this.nextId++, name: input.name, email: input.email };
    this.db.set(user.id, user);
    this.cache.set(user.id, user); // newly created user is cached immediately
    return user;
  }

  cacheStats() {
    return this.cache.stats();
  }

  clearCache(): void {
    this.cache.clear();
  }

  startSweeper(intervalMs: number): void {
    this.cache.startSweeper(intervalMs);
  }

  stopSweeper(): void {
    this.cache.stopSweeper();
  }
}

// --- Application singleton -------------------------------------------------
// Cache: up to 1000 users, each living 60s (per the assignment).
// Queue: process up to 8 "DB" calls concurrently.
export const userService = new UserService(
  new LruCache<number, User>(1000, 60_000),
  new AsyncQueue(8),
);
