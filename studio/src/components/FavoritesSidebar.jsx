import React, { useState, useEffect } from 'react';
import { favoritesApi } from '../api/favorites';
import { Star, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const FavoritesSidebar = () => {
    const [favorites, setFavorites] = useState([]);
    const [recent, setRecent] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            // Load Favorites
            const favResp = await favoritesApi.getFavorites({ page: 0, pageSize: 5 });
            if (favResp.success && favResp.data && Array.isArray(favResp.data.favorites)) {
                setFavorites(favResp.data.favorites);
            }

            // Load Recent (Optional, but good for sidebar)
            const recentResp = await favoritesApi.getRecentViews({ limit: 5 });
            if (recentResp.success && recentResp.data && Array.isArray(recentResp.data.reports)) {
                setRecent(recentResp.data.reports);
            }
        } catch (error) {
            console.error('Failed to load sidebar data:', error);
        }
    };

    const handleReportClick = (report) => {
        // If it's a saved report, we likely want to execute it.
        // For now, simpler to navigate to Reports page with some context, 
        // OR trigger a run if we were on Reports page.
        // But since runs happen on Reports page, let's just navigate to Reports page.
        navigate('/reports');
        // Ideally we'd pass state to auto-run, but for now just navigation.
    };

    if (favorites.length === 0 && recent.length === 0) return null;

    return (
        <div className="space-y-6">
            {/* Favorites Section */}
            {favorites.length > 0 && (
                <div className="bg-white rounded-lg shadow p-4">
                    <h3 className="flex items-center gap-2 font-semibold text-gray-700 mb-3 text-sm uppercase tracking-wide">
                        <Star size={16} className="text-yellow-400 fill-yellow-400" />
                        Favorites
                    </h3>
                    <ul className="space-y-2">
                        {favorites.map(item => (
                            <li key={item.favoriteId} className="group">
                                <div
                                    className="text-sm text-gray-700 hover:text-purple-600 cursor-pointer block truncate transition-colors"
                                    onClick={() => handleReportClick(item.report)}
                                    title={item.report.name}
                                >
                                    {item.report.name}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Recent Section */}
            {recent.length > 0 && (
                <div className="bg-white rounded-lg shadow p-4">
                    <h3 className="flex items-center gap-2 font-semibold text-gray-700 mb-3 text-sm uppercase tracking-wide">
                        <Clock size={16} className="text-blue-500" />
                        Recent
                    </h3>
                    <ul className="space-y-2">
                        {recent.map((item, idx) => (
                            <li key={idx} className="group">
                                <div
                                    className="text-sm text-gray-700 hover:text-purple-600 cursor-pointer block truncate transition-colors"
                                    onClick={() => handleReportClick(item.report)}
                                    title={item.report?.name}
                                >
                                    {item.report?.name || 'Unknown Report'}
                                </div>
                                <div className="text-xs text-gray-400">
                                    {new Date(item.viewedAt).toLocaleDateString()}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default FavoritesSidebar;
