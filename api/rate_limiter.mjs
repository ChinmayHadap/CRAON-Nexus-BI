/**
 * Rate Limiter Middleware (Quick Win)
 * Protects API endpoints from abuse
 * Uses simple in-memory store (suitable for single-instance deployments)
 */

// In-memory request counts
const requestCounts = new Map();

// Cleanup old entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, data] of requestCounts.entries()) {
        if (now - data.windowStart > 60000) { // 1 minute window
            requestCounts.delete(key);
        }
    }
}, 300000);

/**
 * Create rate limiter with configurable limits
 * @param {number} maxRequests - Maximum requests per window
 * @param {number} windowMs - Time window in milliseconds
 */
export function createRateLimiter(maxRequests = 100, windowMs = 60000) {
    return (req, res, next) => {
        // Use IP + path as key for more granular limiting
        const key = `${req.ip || 'unknown'}:${req.path}`;
        const now = Date.now();

        let data = requestCounts.get(key);

        if (!data || (now - data.windowStart > windowMs)) {
            // New window
            data = { count: 1, windowStart: now };
            requestCounts.set(key, data);
        } else {
            data.count++;
        }

        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', maxRequests);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - data.count));
        res.setHeader('X-RateLimit-Reset', Math.ceil((data.windowStart + windowMs) / 1000));

        if (data.count > maxRequests) {
            return res.status(429).json({
                error: 'Too many requests',
                message: `Rate limit exceeded. Maximum ${maxRequests} requests per ${windowMs / 1000} seconds.`,
                retryAfter: Math.ceil((data.windowStart + windowMs - now) / 1000)
            });
        }

        next();
    };
}

// Pre-configured rate limiters for different endpoint types
export const generalLimiter = createRateLimiter(100, 60000);  // 100/min for general
export const exportLimiter = createRateLimiter(10, 60000);    // 10/min for exports
export const reportLimiter = createRateLimiter(30, 60000);    // 30/min for report execution
