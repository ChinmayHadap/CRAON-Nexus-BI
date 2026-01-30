import NodeCache from 'node-cache'
import { logger } from './logger.mjs'

//====================================================================
// CACHE CONFIGURATION - TTL by Data Type
//====================================================================

// Cache TTL strategies (in seconds)
export const CACHE_TTL = {
    // Static/Rarely Changed Data - Long TTL
    FOLDERS: 600,           // 10 minutes - folder hierarchy changes infrequently
    DATASETS: 300,          // 5 minutes - dataset definitions rarely change
    USERS: 300,             // 5 minutes - user data changes infrequently

    // Dynamic Data - Medium TTL
    REPORTS: 180,           // 3 minutes - report results can be cached briefly
    DASHBOARDS: 300,        // 5 minutes - dashboard data moderately dynamic

    // Frequently Changing Data - Short TTL
    REPORT_EXECUTIONS: 60,  // 1 minute - execution history changes frequently
    SCHEDULED_REPORTS: 120, // 2 minutes - schedule data moderately dynamic

    // Meta Data - Long TTL
    META: 600,              // 10 minutes - branches, GSTINs, etc.

    // Default
    DEFAULT: 300            // 5 minutes - default for uncategorized data
}

// Cache instance with default TTL
const cache = new NodeCache({
    stdTTL: CACHE_TTL.DEFAULT,
    checkperiod: 120,  // Check for expired keys every 2 minutes
    useClones: false   // Performance optimization - don't clone objects
})

//====================================================================
// CACHE METRICS
//====================================================================

const metrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    flushes: 0
}

/**
 * Get cache hit rate percentage
 */
export const getCacheHitRate = () => {
    const total = metrics.hits + metrics.misses
    if (total === 0) return 0
    return ((metrics.hits / total) * 100).toFixed(2)
}

/**
 * Get all cache metrics
 */
export const getCacheMetrics = () => {
    return {
        ...metrics,
        hitRate: `${getCacheHitRate()}%`,
        keys: cache.keys().length,
        stats: cache.getStats()
    }
}

/**
 * Reset cache metrics
 */
export const resetCacheMetrics = () => {
    metrics.hits = 0
    metrics.misses = 0
    metrics.sets = 0
    metrics.deletes = 0
    metrics.flushes = 0
}

//====================================================================
// CORE CACHE OPERATIONS
//====================================================================

/**
 * Get value from cache with metrics tracking
 * @param {string} key - Cache key
 * @returns {any} Cached value or undefined
 */
export const getCache = (key) => {
    const value = cache.get(key)

    if (value !== undefined) {
        metrics.hits++
        logger.debug({ key }, `✅ Cache HIT: ${key}`)
    } else {
        metrics.misses++
        logger.debug({ key }, `❌ Cache MISS: ${key}`)
    }

    return value
}

/**
 * Set value in cache with optional TTL
 * @param {string} key - Cache key
 * @param {any} value - Value to cache
 * @param {number} ttl - Time to live in seconds (optional)
 * @returns {boolean} Success status
 */
export const setCache = (key, value, ttl) => {
    const success = cache.set(key, value, ttl)

    if (success) {
        metrics.sets++
        const ttlValue = ttl || CACHE_TTL.DEFAULT
        logger.debug({ key, ttl: ttlValue }, `💾 Cache SET: ${key}`)
    }

    return success
}

/**
 * Delete specific key from cache
 * @param {string} key - Cache key to delete
 * @returns {number} Number of deleted entries
 */
export const deleteCache = (key) => {
    const deleted = cache.del(key)

    if (deleted > 0) {
        metrics.deletes++
        logger.debug({ key }, `🗑️  Cache DELETE: ${key}`)
    }

    return deleted
}

/**
 * Delete multiple keys from cache
 * @param {string[]} keys - Array of cache keys to delete
 * @returns {number} Number of deleted entries
 */
export const deleteCacheKeys = (keys) => {
    const deleted = cache.del(keys)

    if (deleted > 0) {
        metrics.deletes += deleted
        logger.debug({ count: deleted }, `🗑️  Cache DELETE: ${deleted} keys`)
    }

    return deleted
}

/**
 * Delete all keys matching a pattern
 * @param {string} pattern - Pattern to match (e.g., "folders:*")
 * @returns {number} Number of deleted entries
 */
export const deleteCacheByPattern = (pattern) => {
    const keys = cache.keys()
    const matchingKeys = keys.filter(key => {
        // Convert wildcard pattern to regex
        const regexPattern = pattern.replace(/\*/g, '.*')
        return new RegExp(`^${regexPattern}$`).test(key)
    })

    if (matchingKeys.length > 0) {
        return deleteCacheKeys(matchingKeys)
    }

    return 0
}

/**
 * Clear all cache
 */
export const clearCache = () => {
    cache.flushAll()
    metrics.flushes++
    logger.info('🧹 Cache FLUSHED: All keys cleared')
}

/**
 * Check if key exists in cache
 * @param {string} key - Cache key
 * @returns {boolean}
 */
export const hasCache = (key) => {
    return cache.has(key)
}

/**
 * Get TTL for a key
 * @param {string} key - Cache key
 * @returns {number|undefined} TTL in seconds or undefined
 */
export const getCacheTTL = (key) => {
    return cache.getTtl(key)
}

//====================================================================
// CACHE KEY GENERATORS
//====================================================================

/**
 * Generate cache key for folders
 * @param {string} userId - Optional user ID for user-specific caching
 * @returns {string}
 */
export const generateFoldersCacheKey = (userId = 'all') => {
    return `folders:tree:${userId}`
}

/**
 * Generate cache key for datasets list
 * @returns {string}
 */
export const generateDatasetsCacheKey = () => {
    return 'datasets:list'
}

/**
 * Generate cache key for single dataset
 * @param {number} datasetId - Dataset ID
 * @returns {string}
 */
export const generateDatasetCacheKey = (datasetId) => {
    return `dataset:${datasetId}`
}

/**
 * Generate cache key for report execution
 * @param {string} reportName - Report name
 * @param {object} params - Report parameters
 * @returns {string}
 */
export const generateReportCacheKey = (reportName, params = {}) => {
    const paramsStr = JSON.stringify(params)
    return `report:${reportName}:${paramsStr}`
}

/**
 * Generate cache key for dashboard
 * @param {number} dashboardId - Dashboard ID
 * @param {object} filters - Dashboard filters
 * @returns {string}
 */
export const generateDashboardCacheKey = (dashboardId, filters = {}) => {
    const { fromDate = '', toDate = '', branch = '', gstin = '' } = filters
    return `dashboard:${dashboardId}:${fromDate}:${toDate}:${branch}:${gstin}`
}

/**
 * Generic cache key generator from request
 * @param {object} req - Express request object
 * @returns {string}
 */
export const generateCacheKey = (req) => {
    const bodyStr = req.body ? JSON.stringify(req.body) : ''
    const queryStr = req.query ? JSON.stringify(req.query) : ''
    return `req:${req.originalUrl}:${queryStr}:${bodyStr}`
}

//====================================================================
// CACHE INVALIDATION HELPERS
//====================================================================

/**
 * Invalidate all folder caches
 */
export const invalidateFoldersCache = () => {
    logger.debug('♻️  Invalidating folders cache...')
    return deleteCacheByPattern('folders:*')
}

/**
 * Invalidate all dataset caches
 */
export const invalidateDatasetsCache = () => {
    logger.debug('♻️  Invalidating datasets cache...')
    return deleteCacheByPattern('dataset*')
}

/**
 * Invalidate specific dataset cache
 * @param {number} datasetId - Dataset ID
 */
export const invalidateDatasetCache = (datasetId) => {
    logger.debug({ datasetId }, `♻️  Invalidating dataset ${datasetId} cache...`)
    deleteCache(generateDatasetCacheKey(datasetId))
    deleteCache(generateDatasetsCacheKey())
}

/**
 * Invalidate all report caches
 */
export const invalidateReportsCache = () => {
    logger.debug('♻️  Invalidating reports cache...')
    return deleteCacheByPattern('report:*')
}

/**
 * Invalidate specific report cache
 * @param {string} reportName - Report name
 */
export const invalidateReportCache = (reportName) => {
    logger.debug({ reportName }, `♻️  Invalidating report ${reportName} cache...`)
    return deleteCacheByPattern(`report:${reportName}:*`)
}

/**
 * Invalidate all dashboard caches
 */
export const invalidateDashboardsCache = () => {
    logger.debug('♻️  Invalidating dashboards cache...')
    return deleteCacheByPattern('dashboard:*')
}

/**
 * Invalidate specific dashboard cache
 * @param {number} dashboardId - Dashboard ID
 */
export const invalidateDashboardCache = (dashboardId) => {
    logger.debug({ dashboardId }, `♻️  Invalidating dashboard ${dashboardId} cache...`)
    return deleteCacheByPattern(`dashboard:${dashboardId}:*`)
}

//====================================================================
// CACHE MIDDLEWARE
//====================================================================

/**
 * Express middleware for automatic caching
 * @param {object} options - Cache options
 * @param {number} options.ttl - Time to live in seconds
 * @param {function} options.keyGenerator - Function to generate cache key from req
 * @returns {function} Express middleware
 */
export const cacheMiddleware = (options = {}) => {
    const { ttl = CACHE_TTL.DEFAULT, keyGenerator = generateCacheKey } = options

    return (req, res, next) => {
        // Only cache GET requests
        if (req.method !== 'GET') {
            return next()
        }

        const cacheKey = keyGenerator(req)
        const cachedData = getCache(cacheKey)

        if (cachedData) {
            return res.json(cachedData)
        }

        // Override res.json to cache the response
        const originalJson = res.json.bind(res)
        res.json = (data) => {
            setCache(cacheKey, data, ttl)
            return originalJson(data)
        }

        next()
    }
}

//====================================================================
// EXPORTS
//====================================================================

export default {
    // Core operations
    getCache,
    setCache,
    deleteCache,
    deleteCacheKeys,
    deleteCacheByPattern,
    clearCache,
    hasCache,
    getCacheTTL,

    // Key generators
    generateCacheKey,
    generateFoldersCacheKey,
    generateDatasetsCacheKey,
    generateDatasetCacheKey,
    generateReportCacheKey,
    generateDashboardCacheKey,

    // Invalidation
    invalidateFoldersCache,
    invalidateDatasetsCache,
    invalidateDatasetCache,
    invalidateReportsCache,
    invalidateReportCache,
    invalidateDashboardsCache,
    invalidateDashboardCache,

    // Metrics
    getCacheMetrics,
    getCacheHitRate,
    resetCacheMetrics,

    // Middleware
    cacheMiddleware,

    // TTL constants
    CACHE_TTL,

    // Raw cache instance (for advanced use)
    cache
}
