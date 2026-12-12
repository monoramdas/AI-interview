// Rate limiting middleware using in-memory store (for single-server deployment)
// For multi-server deployments, replace with Redis-based store

const rateLimitStore = new Map();

function createRateLimiter({ windowMs = 15 * 60 * 1000, maxRequests = 100, keyPrefix = "api" }) {
  return async function rateLimit(req, res, next) {
    const key = `${keyPrefix}:${req.ip}`;
    const now = Date.now();

    // Clean up expired entries periodically
    if (rateLimitStore.size > 10000) {
      for (const [k, v] of rateLimitStore.entries()) {
        if (v.resetTime < now) rateLimitStore.delete(k);
      }
    }

    let record = rateLimitStore.get(key);
    if (!record || record.resetTime < now) {
      record = { count: 0, resetTime: now + windowMs };
      rateLimitStore.set(key, record);
    }

    record.count++;

    // Set rate limit headers
    res.set({
      "X-RateLimit-Limit": maxRequests,
      "X-RateLimit-Remaining": Math.max(0, maxRequests - record.count),
      "X-RateLimit-Reset": new Date(record.resetTime).toISOString(),
    });

    if (record.count > maxRequests) {
      return res.status(429).json({
        error: "Too many requests. Please wait before trying again.",
        retryAfter: Math.ceil((record.resetTime - now) / 1000),
      });
    }

    next();
  };
}

// Specific limiters for different endpoints
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 10, // 10 requests per 15 min (signup/login)
  keyPrefix: "auth",
});

export const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 20, // 20 AI calls per minute
  keyPrefix: "ai",
});

export const generalLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 60, // 60 requests per minute
  keyPrefix: "general",
});