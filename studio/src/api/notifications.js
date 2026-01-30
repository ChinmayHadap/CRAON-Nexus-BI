import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

const getAuthHeader = () => {
    const token = localStorage.getItem('craon_auth_token') || localStorage.getItem('authToken') || localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Helper to handle API calls
const apiCall = async (method, endpoint, data = null, params = {}) => {
    try {
        const url = `${API_BASE}/notifications${endpoint}`;
        const config = {
            method,
            url,
            headers: getAuthHeader(),
            params,
            data
        };
        const response = await axios(config);
        return response.data; // Return the full response body { success: true, data: ... }
    } catch (error) {
        console.error(`API Error (${endpoint}):`, error);
        throw error;
    }
};

export const notificationApi = {
    // Get unread notification count
    getUnreadCount: () => apiCall('GET', '/unread/count'),

    // Get notifications list
    getNotifications: ({ page = 0, pageSize = 50, unreadOnly = false } = {}) =>
        apiCall('GET', '/', null, { page, pageSize, unreadOnly }),

    // Mark as read
    markAsRead: (notificationId) =>
        apiCall('POST', `/${notificationId}/read`),

    // Mark all as read
    markAllAsRead: () =>
        apiCall('POST', '/read-all'),

    // Delete/Cleanup
    cleanup: () =>
        apiCall('POST', '/cleanup')
};
