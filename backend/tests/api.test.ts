import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { AsyncQueue } from "../src/lib/AsyncQueue";
import { LruCache } from "../src/lib/LruCache";
import { UserService, type User } from "../src/services/userService";

/** Build an app with a fresh, isolated service so tests don't share state. */
function freshApp(dbDelayMs = 0) {
  const service = new UserService(
    new LruCache<number, User>(100, 60_000),
    new AsyncQueue(8),
    dbDelayMs,
  );
  return createApp({ userService: service });
}

describe("GET /users/:id", () => {
  it("returns a known user, reporting cache MISS then HIT", async () => {
    const app = freshApp();

    const first = await request(app).get("/users/1");
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ id: 1, name: "John Doe", email: "john@example.com" });
    expect(first.headers["x-cache"]).toBe("MISS");

    const second = await request(app).get("/users/1");
    expect(second.status).toBe(200);
    expect(second.headers["x-cache"]).toBe("HIT");
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(freshApp()).get("/users/999");
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it("returns 400 for a non-numeric id", async () => {
    const res = await request(freshApp()).get("/users/abc");
    expect(res.status).toBe(400);
  });

  it("returns 429 once the burst limit (5 / 10s) is exceeded", async () => {
    const app = freshApp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await request(app).get("/users/1")).status);
    }
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(statuses[5]).toBe(429);
  });
});

describe("POST /users", () => {
  it("creates a user (201) that is then served from cache", async () => {
    const app = freshApp();

    const created = await request(app)
      .post("/users")
      .send({ name: "Bob", email: "bob@example.com" });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: 4, name: "Bob", email: "bob@example.com" });

    const fetched = await request(app).get("/users/4");
    expect(fetched.status).toBe(200);
    expect(fetched.headers["x-cache"]).toBe("HIT"); // createUser cached it
  });

  it("rejects a missing/invalid body with 400", async () => {
    const res = await request(freshApp()).post("/users").send({ name: "" });
    expect(res.status).toBe(400);
  });
});

describe("cache management endpoints", () => {
  it("reports cache + metrics via GET /cache-status", async () => {
    const app = freshApp();
    await request(app).get("/users/1"); // miss
    await request(app).get("/users/1"); // hit

    const res = await request(app).get("/cache-status");
    expect(res.status).toBe(200);
    expect(res.body.cache).toMatchObject({ hits: 1, misses: 1, size: 1 });
    expect(res.body.metrics.totalRequests).toBeGreaterThan(0);
    expect(typeof res.body.metrics.averageResponseMs).toBe("number");
  });

  it("clears the cache via DELETE /cache", async () => {
    const app = freshApp();
    await request(app).get("/users/1"); // populate cache

    await request(app).delete("/cache");

    const res = await request(app).get("/cache-status");
    expect(res.body.cache.size).toBe(0);
  });
});
