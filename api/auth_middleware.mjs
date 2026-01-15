import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'nexus-secret-key-change-in-production'

/**
 * Middleware to verify JWT token
 */
export function verifyToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No token provided' })
        }

        const token = authHeader.replace('Bearer ', '')
        const decoded = jwt.verify(token, JWT_SECRET)

        req.user = decoded
        next()
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token' })
    }
}

/**
 * Middleware factory to require specific roles
 * @param {string[]} allowedRoles - Array of allowed roles
 */
export function requireRole(allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' })
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'Insufficient permissions',
                required: allowedRoles,
                current: req.user.role
            })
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
