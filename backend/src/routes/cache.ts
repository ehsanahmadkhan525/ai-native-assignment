import { Router } from "express";

import type { Metrics } from "../lib/Metrics";
import type { UserService } from "../services/userService";

/**
 * Cache management + monitoring endpoints (the bonus features):
 *   - GET /cache-status : cache size/hits/misses + request metrics
 *   - DELETE /cache     : clear the whole cache
 */
export function createCacheRouter(service: UserService, metrics: Metrics): Router {
  const router = Router();

  router.get("/cache-status", (_req, res) => {
    res.json({
      cache: service.cacheStats(),
      metrics: metrics.snapshot(),
    });
  });

  router.delete("/cache", (_req, res) => {
    service.clearCache();
    res.json({ message: "Cache cleared." });
  });

  return router;
}
