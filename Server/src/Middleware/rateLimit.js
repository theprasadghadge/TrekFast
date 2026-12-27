/**
 * Small in-memory fixed-window rate limiter (per IP, per limiter instance).
 * Good enough for a single instance; swap for a Redis store if you scale out.
 */
export function rateLimit({ windowMs = 15 * 60 * 1000, max = 100, message } = {}) {
  const hits = new Map();

  function sweep(now) {
    if (hits.size < 5000) return;
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }

  return (req, res, next) => {
    const now = Date.now();
    sweep(now);
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        message: message || `Too many requests. Please try again in ${retryAfter} seconds.`,
      });
    }
    return next();
  };
}
