import axios from 'axios';
import { withSourceHeader } from '../lib/source';

const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_BASE || 'http://localhost:4000/api',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add auth token to requests
apiClient.interceptors.request.use((config) => {
    // Try getting token from localStorage key used in AuthContext
    const token = localStorage.getItem('authToken') || localStorage.getItem('token');

    // Use withSourceHeader helper
    const init = withSourceHeader({ headers: config.headers });
    config.headers = init.headers;

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle responses
apiClient.interceptors.response.use(
    (response) => response.data,
    (error) => {
        // Handle 401 - redirect to login
        if (error.response?.status === 401) {
            // Only redirect if not already on login page to avoid loops
            if (!window.location.pathname.includes('/login')) {
                // window.location.href = '/login'; 
                // Better to let the AuthContext handle this if possible, 
                // but for now we follow the template instructions or keep it simple.
                // The template suggested: window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export { apiClient };
