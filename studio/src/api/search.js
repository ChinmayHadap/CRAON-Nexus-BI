import { apiClient } from './client';

export const searchApi = {
    // Global search
    globalSearch: (query, params = {}) =>
        apiClient.get('/search', { params: { q: query, ...params } }),

    // Search reports
    searchReports: (query, params = {}) =>
        apiClient.get('/search/reports', { params: { q: query, ...params } }),

    // Search datasets
    searchDatasets: (query, params = {}) =>
        apiClient.get('/search/datasets', { params: { q: query, ...params } }),

    // Search folders
    searchFolders: (query, params = {}) =>
        apiClient.get('/search/folders', { params: { q: query, ...params } }),

    // Get suggestions
    getSuggestions: (query, params = {}) =>
        apiClient.get('/search/suggestions', { params: { q: query, ...params } }),

    // Get search help
    getSearchHelp: () =>
        apiClient.get('/search/help')
};
