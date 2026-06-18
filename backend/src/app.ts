import cors from "cors";
import express from "express";

import { Metrics } from "./lib/Metrics";
import { RateLimiter, rateLimit } from "./lib/RateLimiter";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import { createCacheRouter } from "./routes/cache";
import { createUsersRouter } from "./routes/users";
import { userService as defaultUserService, UserService } from "./services/userService";

export interface AppDeps {
  /** Override the user service (tests inject a fresh, isolated instance). */
  userService?: UserService;
  /** Override the rate limiter (tests inject one with custom windows). */
  rateLimiter?: RateLimiter;
  /** Override the metrics collector (tests can inspect it). */
  metrics?: Metrics;
}

/**
 * Builds the Express application. Kept separate from `listen()` (see server.ts)
 * so tests can drive the app without opening a real network port.
 */
export function createApp(deps: AppDeps = {}) {
  const service = deps.userService ?? defaultUserService;
  const metrics = deps.metrics ?? new Metrics();
  const limiter =
    deps.rateLimiter ??
    new RateLimiter([
      { limit: 5, windowMs: 10_000 }, // burst: 5 requests / 10s
      { limit: 10, windowMs: 60_000 }, // sustained: 10 requests / 60s
    ]);

  const app = express();

  // --- Global middleware ---
  app.use(cors()); // allow browser front-ends on other origins to call us
  app.use(express.json()); // parse JSON request bodies into req.body
  app.use(requestLogger(metrics)); // log + time every request

  // --- Health check ---
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // --- Cache management + monitoring (not rate-limited) ---
  app.use(createCacheRouter(service, metrics));

  // --- User API (rate-limited) ---
  app.use("/users", rateLimit(limiter), createUsersRouter(service));

  // --- Fallbacks (order matters: 404 first, then the error handler) ---
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
