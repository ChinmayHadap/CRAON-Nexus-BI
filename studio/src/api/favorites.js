import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

const getAuthHeader = () => {
    const token = localStorage.getItem('craon_auth_token') || localStorage.getItem('authToken') || localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Helper to handle API calls
const apiCall = async (method, endpoint, data = null, params = {}) => {
    try {
        const url = `${API_BASE}/user${endpoint}`;
        const config = {
            method,
            url,
            headers: getAuthHeader(),
            params,
            data
        };
        const response = await axios(config);
        return response.data; // Return the full response body
    } catch (error) {
        console.error(`API Error (${endpoint}):`, error);
        throw error;
    }
};

export const favoritesApi = {
    // Get favorites
    getFavorites: ({ page = 0, pageSize = 20 } = {}) =>
        apiCall('GET', '/favorites', null, { page, pageSize }),

    // Add to favorites
    addFavorite: (reportId) =>
        apiCall('POST', `/favorites/${reportId}`),

    // Remove from favorites
    removeFavorite: (reportId) =>
        apiCall('DELETE', `/favorites/${reportId}`),

    // Check if favorited
    isFavorited: (reportId) =>
        apiCall('GET', `/favorites/${reportId}/status`),

    // Get recent views
    getRecentViews: ({ limit = 10 } = {}) =>
        apiCall('GET', '/recent', null, { limit }),

    // Record view
    recordView: (reportId) =>
        apiCall('POST', `/recent/${reportId}`)
};
