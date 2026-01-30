import express from 'express'
import { verifyToken } from './auth_middleware.mjs'
import {
    getCacheMetrics,
    getCacheHitRate,
    resetCacheMetrics,
    clearCache
} from './cache_service.mjs'
import { AppError } from './enhanced_error_handler.mjs'

const router = express.Router()
router.use(express.json())

//====================================================================
// CACHE MONITORING & MANAGEMENT ENDPOINTS
//====================================================================

/**
 * GET /api/cache/metrics - Get cache statistics
 * Returns hit/miss rates, cache size, and performance metrics
 * Accessible to all authenticated users
 */
router.get('/api/cache/metrics', verifyToken, (req, res, next) => {
    try {
        const metrics = getCacheMetrics()
        res.sendSuccess({ metrics });
    } catch (error) {
        next(error);
    }
})

/**
 * POST /api/cache/metrics/reset - Reset cache metrics
 * Resets hit/miss counters to zero
 * Requires Admin role
 */
router.post('/api/cache/metrics/reset', verifyToken, (req, res, next) => {
    try {
        const userRole = req.user?.role || 'Viewer'
        if (userRole !== 'Admin') {
            throw new AppError('FORBIDDEN', 'Admin access required');
        }

        resetCacheMetrics()
        res.sendSuccess(null, { message: 'Cache metrics reset successfully' });
    } catch (error) {
        next(error);
    }
})

/**
 * DELETE /api/cache - Clear all cache
 * Removes all cached data
 * Requires Admin role
 */
router.delete('/api/cache', verifyToken, (req, res, next) => {
    try {
        const userRole = req.user?.role || 'Viewer'
        if (userRole !== 'Admin') {
            throw new AppError('FORBIDDEN', 'Admin access required');
        }

        clearCache()
        res.sendSuccess(null, { message: 'Cache cleared successfully' });
    } catch (error) {
        next(error);
    }
})

/**
 * GET /api/cache/health - Cache health check
 * Returns basic cache health status
 */
router.get('/api/cache/health', verifyToken, (req, res, next) => {
    try {
        const hitRate = parseFloat(getCacheHitRate())
        const metrics = getCacheMetrics()

        const health = {
            status: 'healthy',
            hitRate: `${hitRate}%`,
            keys: metrics.keys,
            performance: hitRate >= 70 ? 'excellent' :
                         hitRate >= 50 ? 'good' :
                         hitRate >= 30 ? 'fair' : 'poor',
            recommendations: []
        }

        if (hitRate < 30) {
            health.recommendations.push('Cache hit rate is low. Consider increasing TTL values.')
        }

        if (metrics.keys > 1000) {
            health.recommendations.push('High number of cache keys. Consider clearing stale data.')
        }

        res.sendSuccess(health);
    } catch (error) {
        next(error);
    }
})

export default router
