import { logger } from '../logger.mjs';

/**
 * Request logging middleware
 * Logs all API requests with timing
 */
export function requestLogger(req, res, next) {
    const start = Date.now();

    // Log request (optional, can result in double logging if morgan is used, but this is custom structured)
    // Using debug level for request start to avoid noise
    // logger.debug({
    //     type: 'request',
    //     method: req.method,
    //     url: req.url,
    //     ip: req.ip,
    //     user: req.user?.id || 'anonymous'
    // });

    // Log response
    res.on('finish', () => {
        const duration = Date.now() - start;

        logger.info({
            type: 'response',
            method: req.method,
            url: req.url,
            status: res.statusCode,
            duration: `${duration}ms`,
            user: req.user?.id || 'anonymous'
        });

        // Alert on slow requests (> 5 seconds)
        if (duration > 5000) {
            logger.warn({
                type: 'slow_request',
                method: req.method,
                url: req.url,
                duration: `${duration}ms`
            });
        }
    });

    next();
}
