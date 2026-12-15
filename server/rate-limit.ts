import type { NextFunction, Request, Response } from "express";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function rateLimit(options: {
  windowMs: number;
  max: number;
  /**
   * Bucket key. Defaults to `<client-ip>:<path>`. Pass a generator to key by
   * the authenticated user (so one caller cannot exhaust another's budget
   * behind a shared NAT) with an IP fallback for anonymous traffic.
   */
  keyGenerator?: (req: Request) => string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = options.keyGenerator
      ? options.keyGenerator(req)
      : `${req.ip ?? "unknown"}:${req.path}`;
    const now = Date.now();
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    current.count += 1;
    if (current.count > options.max) {
      res.status(429).json({
        message: "Too many requests",
        requestId: req.requestId,
      });
      return;
    }

    next();
  };
}
