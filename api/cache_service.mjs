import NodeCache from 'node-cache'

const cache = new NodeCache({ stdTTL: 300, checkperiod: 600 }) // TTL: 5 minutes

export const getCache = (key) => {
    return cache.get(key)
}

export const setCache = (key, value, ttl) => {
    return cache.set(key, value, ttl)
}

export const clearCache = () => {
    cache.flushAll()
}

// Middleware helper key generator
export const generateCacheKey = (req) => {
    // Simple key based on URL and Body
    const bodyStr = req.body ? JSON.stringify(req.body) : ''
    // Hash it for safety if needed, but simple string concat is fine for now
    // Only use for read-only endpoints effectively
    return `req:${req.originalUrl}:${bodyStr}`
}

export default cache
