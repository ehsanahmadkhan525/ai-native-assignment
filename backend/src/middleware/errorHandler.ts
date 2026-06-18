import type { NextFunction, Request, Response } from "express";

/** Catch-all for routes that don't exist -> 404 JSON. */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Not found." });
}

/**
 * Central error handler. Express recognizes an error handler by its FOUR
 * arguments, so `next` must stay in the signature even though it's unused.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error." });
}
