// rbac_middleware.mjs
// Role-Based Access Control (RBAC) middleware
// Provides authorization checks for protected routes

/**
 * Middleware factory to check if user has required role(s)
 * @param {string[]} allowedRoles - Array of role names that can access the route
 * @returns {Function} Express middleware function
 * 
 * @example
 * router.get('/admin', authorize(['admin']), (req, res) => {
 *   res.json({ message: 'Admin only' });
 * });
 */
export function authorize(allowedRoles) {
    return (req, res, next) => {
        // Ensure user is authenticated first
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: {
                    code: 'ERR_UNAUTHORIZED',
                    message: 'Authentication required'
                }
            });
        }

        // Check if user's role is in the allowed roles list
        const userRole = req.user.role || 'user';

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'ERR_FORBIDDEN',
                    message: 'Insufficient permissions',
                    details: {
                        required: allowedRoles,
                        current: userRole
                    }
                }
            });
        }

        // User has required role, proceed
        next();
    };
}

/**
 * Check if user is admin
 * Convenience wrapper for authorize(['admin'])
 */
export const requireAdmin = authorize(['admin']);

/**
 * Check if user is admin or manager
 */
export const requireManager = authorize(['admin', 'manager']);

/**
 * Check if user owns the resource or is admin
 * @param {Function} getResourceOwnerId - Function that extracts owner ID from request
 */
export function authorizeOwnerOrAdmin(getResourceOwnerId) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                error: {
                    code: 'ERR_UNAUTHORIZED',
                    message: 'Authentication required'
                }
            });
        }

        const ownerId = getResourceOwnerId(req);
        const isOwner = req.user.id === ownerId;
        const isAdmin = req.user.role === 'admin';

        if (!isOwner && !isAdmin) {
            return res.status(403).json({
                success: false,
                error: {
                    code: 'ERR_FORBIDDEN',
                    message: 'You can only access your own resources'
                }
            });
        }

        next();
    };
}
