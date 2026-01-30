import { apiClient } from './client';

export const auditApi = {
    // Get audit trail for entity
    getEntityAudit: (entityType, entityId, params = {}) =>
        apiClient.get(`/audit/entity/${entityType}/${entityId}`, { params }),

    // Get user activity
    getUserActivity: (userId, params = {}) =>
        apiClient.get(`/audit/user/${userId}`, { params }),

    // Get my activity
    getMyActivity: (params = {}) =>
        apiClient.get('/audit/my-activity', { params }),

    // Get recent activity (admin)
    getRecentActivity: (params = {}) =>
        apiClient.get('/audit/recent', { params }),

    // Get audit statistics (admin)
    getStatistics: (params = {}) =>
        apiClient.get('/audit/statistics', { params }),

    // Search audit logs (admin)
    searchAudit: (params = {}) =>
        apiClient.get('/audit/search', { params })
};
