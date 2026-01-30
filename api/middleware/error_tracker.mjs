import { logger } from '../logger.mjs';

/**
 * Error tracking middleware
 * Logs all errors and can send to external service
 */
export function errorTracker(err, req, res, next) {
    // Log error with context
    logger.error({
        type: 'error',
        message: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method,
        user: req.user?.id || 'anonymous',
        body: req.body
    });

    // Send to Sentry or other error tracking service
    if (process.env.SENTRY_DSN) {
        // Sentry.captureException(err);
    }

    // Don't expose error details in production
    const message = process.env.NODE_ENV === 'production'
        ? 'An error occurred. Please try again.'
        : err.message;

    // Check if headers already sent
    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({
        success: false,
        error: message
    });
}
