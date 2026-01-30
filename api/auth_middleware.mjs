import jwt from 'jsonwebtoken';
import { AppError } from './enhanced_error_handler.mjs';
import { logger } from './logger.mjs';

// JWT_SECRET must be set via environment variable - NO DEFAULT for security
const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
    throw new Error(
        '❌ CRITICAL: JWT_SECRET environment variable is not set. ' +
        'This is required for secure authentication. ' +
        'Generate a strong secret: openssl rand -base64 32'
    )
}

/**
 * Middleware to verify JWT token
 */
export function verifyToken(req, res, next) {
    try {
        logger.debug({ url: req.url, correlationId: req.correlationId }, 'Verifying token');
        const authHeader = req.headers.authorization

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new AppError('UNAUTHORIZED', 'No token provided');
        }

        const token = authHeader.replace('Bearer ', '')
        const decoded = jwt.verify(token, JWT_SECRET)

        req.user = decoded
        next()
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            next(new AppError('INVALID_TOKEN'));
        } else {
            next(error);
        }
    }
}

/**
 * Middleware factory to require specific roles
 * @param {string[]} allowedRoles - Array of allowed roles
 */
export function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return next(new AppError('UNAUTHORIZED'));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(new AppError('FORBIDDEN', `Requires one of: ${allowedRoles.join(', ')}`, {
                required: allowedRoles,
                current: req.user.role
            }));
        }

        next()
    }
}

/**
 * Optional auth middleware - attaches user if token exists but doesn't fail if missing
 */
export function optionalAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.replace('Bearer ', '')
            const decoded = jwt.verify(token, JWT_SECRET)
            req.user = decoded
        }
    } catch (error) {
        // Ignore errors for optional auth
    }

    next()
}
