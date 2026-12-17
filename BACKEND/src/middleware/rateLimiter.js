import { TooManyRequestsError } from "../utils/errorHandler.js";

const registeredStores = [];

export const resetAllRateLimiters = () => {
  for (const store of registeredStores) {
    store.clear();
  }
};

export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  keyPrefix = "rl",
  message = "Too many requests, please try again later",
  skip = () => false,
} = {}) => {
  const hits = new Map();
  registeredStores.push(hits);

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 30_000));
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return (req, res, next) => {
    if (skip(req)) return next();

    const now = Date.now();
    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${keyPrefix}:${clientIp}`;

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return next(new TooManyRequestsError(message, "RATE_LIMITED"));
    }

    return next();
  };
};
