import { describe, expect, it, vi } from "vitest";

import { AsyncQueue } from "../src/lib/AsyncQueue";
import { LruCache } from "../src/lib/LruCache";
import { UserService, type User } from "../src/services/userService";

function makeService(dbDelayMs = 20) {
  const cache = new LruCache<number, User>(100, 60_000);
  const queue = new AsyncQueue(8);
  const service = new UserService(cache, queue, dbDelayMs);
  return { service, cache, queue };
}

describe("UserService", () => {
  it("returns a known user (cache miss first, hit second)", async () => {
    const { service } = makeService();

    const first = await service.getUser(1);
    expect(first.user).toEqual({ id: 1, name: "John Doe", email: "john@example.com" });
    expect(first.cached).toBe(false); // came from the "database"

    const second = await service.getUser(1);
    expect(second.user?.name).toBe("John Doe");
    expect(second.cached).toBe(true); // served from cache
  });

  it("coalesces concurrent requests for the same id into ONE db fetch", async () => {
    const { service, queue } = makeService();
    const addSpy = vi.spyOn(queue, "add");

    // 50 simultaneous requests for an uncached user.
    const results = await Promise.all(Array.from({ length: 50 }, () => service.getUser(2)));

    // Single-flight: only one task was ever enqueued.
    expect(addSpy).toHaveBeenCalledTimes(1);
    // ...yet every caller got the correct answer.
    expect(results.every((r) => r.user?.id === 2)).toBe(true);
  });

  it("returns null for an unknown id (so the route can 404)", async () => {
    const { service } = makeService();
    const result = await service.getUser(999);
    expect(result.user).toBeNull();
  });

  it("creates a user, stores it, and caches it", async () => {
    const { service } = makeService();
    const created = service.createUser({ name: "Bob", email: "bob@example.com" });
    expect(created.id).toBe(4);

    const fetched = await service.getUser(4);
    expect(fetched.user?.name).toBe("Bob");
    expect(fetched.cached).toBe(true); // createUser cached it, so no db round-trip
  });
});
