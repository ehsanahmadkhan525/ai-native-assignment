# User-Data API

An Express + TypeScript API that serves user data with an **LRU cache**, **dual-window
rate limiting**, **single-flight request de-duplication**, and **async queue** processing —
plus request logging/metrics and cache-management endpoints.

## Run it

```bash
pnpm install
pnpm dev          # starts on http://localhost:3000 (override with PORT=4000 pnpm dev)
```

Or with [`just`](https://github.com/casey/just):

```bash
just install      # pnpm install
just api          # pnpm dev
just tests        # pnpm test
just build        # pnpm build  (type-check + compile to dist/)
just lint         # pnpm lint
```

> **Note:** if port 3000 is busy you'll see `EADDRINUSE`. Start on another port with
> `PORT=4000 pnpm dev`.

## Endpoints

| Method & path | Description | Success | Errors |
| --- | --- | --- | --- |
| `GET /users/:id` | Fetch a user. Cache hit → instant; miss → ~200ms "DB" read. Sets `X-Cache: HIT\|MISS`. | `200` user | `400` bad id, `404` unknown id, `429` rate-limited |
| `POST /users` | Create a user `{ name, email }`; stored and cached. | `201` user | `400` invalid body, `429` |
| `GET /cache-status` | Cache size/hits/misses + request metrics (avg response time, error rate). | `200` | — |
| `DELETE /cache` | Clear the entire cache. | `200` | — |
| `GET /health` | Liveness check. | `200` | — |

### Quick manual test

```bash
curl -i localhost:3000/users/1          # 1st call ~200ms, X-Cache: MISS
curl -i localhost:3000/users/1          # 2nd call instant, X-Cache: HIT
curl -i localhost:3000/users/999        # 404
curl -X POST localhost:3000/users -H 'Content-Type: application/json' \
     -d '{"name":"Bob","email":"bob@example.com"}'
curl localhost:3000/cache-status
for i in $(seq 1 12); do curl -s -o /dev/null -w "%{http_code} " localhost:3000/users/2; done  # see 429s
```

## How it works

### Caching strategy — LRU + TTL ([`src/lib/LruCache.ts`](src/lib/LruCache.ts))
A generic cache backed by a JS `Map` (which preserves insertion order):

- **LRU eviction:** capacity is bounded (1000 entries). On a hit we delete + re-insert the
  key so it becomes "most recently used"; when full, the *first* key (least recently used)
  is evicted.
- **TTL:** every entry stores an `expiresAt` (now + 60s). Reads past that are treated as a
  miss and evicted lazily. A **background sweeper** (`setInterval`, 30s, `.unref()`ed) also
  removes expired entries proactively so memory stays tidy between reads.
- **Stats:** hits, misses, current size — surfaced at `GET /cache-status`.

### Concurrency — single-flight + async queue ([`src/services/userService.ts`](src/services/userService.ts), [`src/lib/AsyncQueue.ts`](src/lib/AsyncQueue.ts))
- **Single-flight:** an in-flight `Map<id, Promise>` ensures that if N requests for the
  same uncached id arrive at once, only **one** "DB" fetch runs; the others await the same
  promise and share the result. (Tested: 50 concurrent requests → 1 fetch.)
- **Async queue:** the simulated DB reads run through a concurrency-limited FIFO queue
  (max 8 at a time), so a traffic spike can't launch unbounded parallel work. The event
  loop is never blocked — the 200ms latency is a `setTimeout`, not a busy-wait.
- On success the result is cached, so subsequent reads skip the DB entirely.

### Rate limiting — dual sliding window ([`src/lib/RateLimiter.ts`](src/lib/RateLimiter.ts))
Two limits enforced together, keyed by client IP:
- **Burst:** 5 requests / 10 seconds
- **Sustained:** 10 requests / 60 seconds

We keep a per-IP list of recent request timestamps and count how many fall in each window;
a request passes only if it satisfies **both**. Exceeding either returns `429` with a
`Retry-After` header. Blocked requests aren't recorded, so a client recovers by backing off.

### Monitoring ([`src/middleware/requestLogger.ts`](src/middleware/requestLogger.ts), [`src/lib/Metrics.ts`](src/lib/Metrics.ts))
Every request is timed and logged (`METHOD path -> status durationMs`); a `Metrics` collector
accumulates total requests, average response time, and error rate, exposed at
`GET /cache-status`.

## Architecture & trade-offs

- **Dependency injection via factories.** `createApp({ userService, rateLimiter, metrics })`
  and the route factories take their dependencies as arguments, so tests run against fresh,
  isolated instances (no shared global state between tests).
- **Hand-rolled primitives.** The cache, rate limiter, and queue are implemented from
  scratch rather than pulled from libraries — that's the point of the exercise, and it keeps
  the dependency surface tiny (`express`, `cors`).
- **In-memory everything.** State lives in the process, so it resets on restart and wouldn't
  scale horizontally. For multiple instances you'd move the cache/limiter to Redis. This is
  a deliberate scope choice for the assignment.
- **`app` is separate from `listen`.** [`src/app.ts`](src/app.ts) builds the app;
  [`src/server.ts`](src/server.ts) starts it. Tests import the app directly via `supertest`
  without binding a port.

## Tests

```bash
pnpm test         # 21 tests across the units below
```

- [`tests/LruCache.test.ts`](tests/LruCache.test.ts) — hits/misses, TTL expiry (fake timers),
  LRU eviction, recency protection, sweeper.
- [`tests/userService.test.ts`](tests/userService.test.ts) — cache miss→hit, **single-flight**
  (50 concurrent → 1 fetch), 404, create+cache.
- [`tests/RateLimiter.test.ts`](tests/RateLimiter.test.ts) — burst limit, window recovery,
  sustained limit, per-client isolation.
- [`tests/api.test.ts`](tests/api.test.ts) — HTTP integration via `supertest`: 200/404/400/429,
  `X-Cache` header, `POST /users`, `GET /cache-status`, `DELETE /cache`.

## Project structure

```
src/
├── app.ts                    # builds the Express app (DI-friendly)
├── server.ts                 # starts the app + background sweeper
├── lib/
│   ├── LruCache.ts           # LRU + TTL cache with stats + sweeper
│   ├── AsyncQueue.ts         # concurrency-limited FIFO task queue
│   ├── RateLimiter.ts        # dual sliding-window limiter + middleware
│   └── Metrics.ts            # request metrics (avg time, error rate)
├── middleware/
│   ├── requestLogger.ts      # times + logs requests, feeds Metrics
│   └── errorHandler.ts       # 404 + central error handler
├── routes/
│   ├── users.ts              # GET /users/:id, POST /users
│   └── cache.ts              # GET /cache-status, DELETE /cache
└── services/
    └── userService.ts        # mock DB + cache + single-flight + queue
```
