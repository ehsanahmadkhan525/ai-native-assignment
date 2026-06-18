import { Router } from "express";

import type { UserService } from "../services/userService";

/**
 * Builds the `/users` router. Taking the service as an argument (instead of
 * importing the singleton directly) keeps the route easy to test with a fresh,
 * isolated service instance.
 */
export function createUsersRouter(service: UserService): Router {
  const router = Router();

  // POST /users — create a user (added to the mock "database" and cached).
  router.post("/", (req, res) => {
    const { name, email } = (req.body ?? {}) as { name?: unknown; email?: unknown };
    if (typeof name !== "string" || name.trim() === "") {
      res.status(400).json({ error: "'name' is required and must be a non-empty string." });
      return;
    }
    if (typeof email !== "string" || email.trim() === "") {
      res.status(400).json({ error: "'email' is required and must be a non-empty string." });
      return;
    }
    const user = service.createUser({ name: name.trim(), email: email.trim() });
    res.status(201).json(user);
  });

  // GET /users/:id — fetch a user (cache -> single-flight -> "database").
  router.get("/:id", async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "User id must be a positive integer." });
      return;
    }

    try {
      const { user, cached } = await service.getUser(id);
      if (!user) {
        res.status(404).json({ error: `User ${id} not found.` });
        return;
      }
      // Handy for testing the caching effect from the client side.
      res.setHeader("X-Cache", cached ? "HIT" : "MISS");
      res.json(user);
    } catch (err) {
      next(err); // hand off to the central error handler
    }
  });

  return router;
}
