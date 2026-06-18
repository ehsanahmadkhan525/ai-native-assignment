import type { NextFunction, Request, Response } from "express";

import type { Metrics } from "../lib/Metrics";

/**
 * Logs each request once it finishes (method, path, status, duration) and feeds
 * the duration/status into the shared Metrics instance.
 *
 * We hook `res.on("finish")` rather than wrapping `next()` so we measure the
 * full request lifecycle, including time spent in the route handler.
 */
export function requestLogger(metrics: Metrics) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = process.hrtime.bigint();

    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
      metrics.record(durationMs, res.statusCode);
      console.log(
        `${req.method} ${req.originalUrl} -> ${res.statusCode} ${durationMs.toFixed(1)}ms`,
      );
    });

    next();
  };
}
