# Testing Guide

A step-by-step way to verify everything in this repo — both the **backend** (User API) and the
**frontend** (Seating Map). Each part has **automated tests** (run by a tool) and **manual tests**
(you do them by hand). No prior experience needed — just copy/paste the commands.

> **Tip:** you'll want **two terminal tabs** open — one for the backend, one for the frontend.
> Commands assume you start from the repo root: `/home/ehsan/ai-native-assignment`.

---

## 0. One-time setup

Install dependencies for both projects:

```bash
cd backend && pnpm install
cd ../frontend && pnpm install
```

---

## 1. Backend — automated tests

These run in seconds and check the cache, rate limiter, single-flight, and all endpoints.

```bash
cd backend
pnpm test
```

✅ **Expect:** `Test Files  4 passed (4)` and `Tests  21 passed (21)`.

What they prove (you don't have to do anything — the tool checks it):
- the LRU cache expires after 60s and evicts the least-recently-used entry,
- **50 simultaneous requests for the same user trigger only ONE "database" call** (single-flight),
- unknown id → 404, too many requests → 429,
- `POST /users`, `GET /cache-status`, `DELETE /cache` all work.

Optional quality gates (all should print no errors):

```bash
pnpm typecheck   # TypeScript types are valid
pnpm lint        # code style is clean
pnpm build       # compiles to dist/  (then `pnpm start` would run it)
```

---

## 2. Backend — manual tests (curl)

### 2.1 Start the server

```bash
cd backend
pnpm dev
```

✅ **Expect:** `API listening on http://localhost:3000`

> **If you see `EADDRINUSE` (port busy):** start on another port with `PORT=4000 pnpm dev`,
> and use `4000` instead of `3000` in the commands below.

Leave this running and open your **second terminal** for the curl commands.

### 2.2 The caching effect (the headline feature)

```bash
# First call: goes to the "database" — takes ~200ms, header says MISS
curl -i -w "\nTime: %{time_total}s\n" http://localhost:3000/users/1

# Second call: served from cache — near-instant, header says HIT
curl -i -w "\nTime: %{time_total}s\n" http://localhost:3000/users/1
```

✅ **Expect:** first call ~`0.2s` with `X-Cache: MISS`; second call ~`0.00s` with `X-Cache: HIT`.
Both return `{"id":1,"name":"John Doe","email":"john@example.com"}`.

### 2.3 Errors

```bash
curl -i http://localhost:3000/users/999     # unknown user
curl -i http://localhost:3000/users/abc     # invalid id
```

✅ **Expect:** `999` → **404** `{"error":"User 999 not found."}`; `abc` → **400**.

### 2.4 Rate limiting (max 5 in 10s burst, 10 per minute)

```bash
for i in $(seq 1 8); do
  curl -s -o /dev/null -w "request $i -> %{http_code}\n" http://localhost:3000/users/2
done
```

✅ **Expect:** the first few return `200`, then `429` once you exceed the burst limit.
Wait ~10 seconds and they'll succeed again. (Only `/users` is rate-limited — `/health` and
`/cache-status` are not.)

### 2.5 Create a user, then read it from cache

```bash
curl -i -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Bob","email":"bob@example.com"}'

curl -i http://localhost:3000/users/4        # the new user, served from cache (X-Cache: HIT)
```

✅ **Expect:** POST → **201** with `{"id":4,...}`; the GET → **200** with `X-Cache: HIT`.

### 2.6 Cache status + clearing

```bash
curl http://localhost:3000/cache-status       # size, hits, misses, avg response time
curl -X DELETE http://localhost:3000/cache     # clear it
curl http://localhost:3000/cache-status        # size is now 0
```

✅ **Expect:** status shows `{"cache":{...},"metrics":{...}}`; after DELETE, `cache.size` is `0`.

When done, stop the server with **Ctrl+C** in its terminal.

---

## 3. Frontend — automated tests

```bash
cd frontend
pnpm test
```

✅ **Expect:** `Test Files  4 passed (4)` and `Tests  17 passed (17)`.

These check: the 8-seat cap, `localStorage` persistence, seats render and respond to
click + keyboard, and the full select-and-see-the-subtotal flow.

Optional quality gates:

```bash
pnpm lint          # clean
pnpm exec tsc -b   # types valid
pnpm build         # production build succeeds
```

---

## 4. Frontend — manual tests (in the browser)

### 4.1 Start the app

```bash
cd frontend
pnpm dev
```

Open the printed URL (usually **http://localhost:5173**) in your browser.

✅ **Expect:** the whole arena renders — 30 sections, 15,000 seats, color-coded
(green = available, amber = reserved, grey = sold, purple = held).

### 4.2 Go through this checklist

| # | Do this | ✅ Expect |
|---|---------|-----------|
| 1 | Look at the map | All seats visible, auto-fit to the screen |
| 2 | **Scroll** / drag the scrollbars | Pans around smoothly (no lag) |
| 3 | Hold **Ctrl** (or **⌘**) and scroll | Zooms in/out toward the cursor; `+ / − / Fit` buttons also work |
| 4 | **Click** a green (available) seat | Turns blue; the sidebar **Seat details** fills in; subtotal updates |
| 5 | Click a **grey (sold)** seat | Nothing happens (can't select unavailable) |
| 6 | Select seats until you have **8** | A 9th won't add — you're capped at 8 |
| 7 | Watch **Your selection** in the sidebar | Lists each seat + price, with a running **Subtotal** |
| 8 | Click the **×** next to a seat (or **Clear all**) | Removes it / empties the list; subtotal updates |
| 9 | Press **Tab** until the map has a blue outline, then use **arrow keys** | A white ring (the cursor) moves between seats |
| 10 | Press **Enter** or **Space** on a seat | Selects/deselects it (keyboard selection) |
| 11 | Click **Heat-map by price** in the sidebar | Seats recolor by price tier; the legend updates |
| 12 | Select a few seats, then **reload the page** (F5) | Your selection is **still there** (localStorage) |
| 13 | Make the window **narrow** (or use DevTools device mode) | Sidebar stacks **below** the map (responsive) |

### 4.3 Accessibility spot-check (optional)

- Right-click a seat → **Inspect**. You should see a `<circle>` with `role="option"` and an
  `aria-label` like `Section S14 · Row 2 · Seat 9, $150.00, available`.
- The map container is `role="listbox"` with `aria-activedescendant` pointing at the active seat.
- If you have a screen reader (VoiceOver on Mac: ⌘+F5), selecting a seat announces e.g.
  *"Selected Section S14 · Row 2 · Seat 9. 3 of 8 seats selected."*

When done, stop the dev server with **Ctrl+C**.

---

## 5. Run everything at once (quick gate)

From the repo root, to confirm both projects are healthy:

```bash
( cd backend  && pnpm test && pnpm lint && pnpm typecheck ) && \
( cd frontend && pnpm test && pnpm lint && pnpm exec tsc -b ) && \
echo "ALL GREEN ✅"
```

✅ **Expect:** ends with `ALL GREEN ✅`.

---

## Troubleshooting

- **`EADDRINUSE` / port already in use:** another process holds the port. Use a different one
  (`PORT=4000 pnpm dev` for the backend; Vite auto-picks the next free port for the frontend).
- **A dev server seems stuck running after you closed the terminal:** `pnpm dev` spawns a child
  process. Find it with `pgrep -af "cli.mjs watch"` (backend) or `pgrep -af vite` (frontend) and
  `kill <pid>`.
- **`command not found: just`:** the `just` commands are optional shortcuts. Install it
  (`brew install just` / `cargo install just` / `apt install just`) or just use the `pnpm`
  commands shown above.
