import { tooMany } from "../errors.js";

// Small in-memory rate limiter. One bucket per key. Not shared across processes.
export function createRateLimiter() {
  const buckets = new Map();
  return function rateCheck(key, limit, windowMs) {
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    bucket.count += 1;
    if (bucket.count > limit) throw tooMany();
  };
}
