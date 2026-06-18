# Full-Stack Take-Home: Seating Map + User API

This repository contains **two independent projects**, each in its own folder with its
own dependencies, scripts, and README:

| Folder | What it is | Stack |
| --- | --- | --- |
| [`frontend/`](./frontend) | Interactive event **seating map** — click/keyboard-select up to 8 seats, live subtotal, accessible, handles ~15k seats | Vite + React 18 + TypeScript |
| [`backend/`](./backend) | **User-data API** — LRU cache, rate limiting, single-flight de-duplication, async queue | Express + TypeScript |

## Running them

Each project runs on its own. Open its folder and follow its README. In short:

```bash
# Frontend
cd frontend && pnpm install && pnpm dev

# Backend (in a second terminal)
cd backend && pnpm install && pnpm dev
```

Both folders also ship a [`justfile`](https://github.com/casey/just) for shorter commands
(e.g. `just install`, then `just web` / `just api`). See each project's README for details.
