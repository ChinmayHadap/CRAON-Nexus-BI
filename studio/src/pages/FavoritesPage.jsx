import React, { useState, useEffect } from 'react';
import { Star, Trash2, Play, ChevronLeft } from 'lucide-react';
import { favoritesApi } from '../api/favorites'; // Corrected import to use object
import FavoriteButton from '../components/FavoriteButton';

export default function FavoritesPage() {
    const [favorites, setFavorites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const pageSize = 20;

    useEffect(() => {
        fetchFavorites();
    }, [page]);

    async function fetchFavorites() {
        try {
            setLoading(true);
            const data = await favoritesApi.getFavorites({ page, pageSize });
            setFavorites(data.favorites || data.data?.favorites || []);
            // data.total might be at top level or inside data
            const total = data.total || data.data?.total || 0;
            setTotalPages(Math.ceil(total / pageSize));
        } catch (error) {
            console.error('Failed to fetch favorites:', error);
        } finally {
            setLoading(false);
        }
    }

    async function handleRemoveFavorite(reportId) {
        if (!confirm('Remove this report from favorites?')) return;

        try {
            await favoritesApi.removeFavorite(reportId);
            setFavorites(prev => prev.filter(fav => fav.report.id !== reportId));
        } catch (error) {
            console.error('Failed to remove favorite:', error);
            alert('Failed to remove favorite. Please try again.');
        }
    }

    if (loading && favorites.length === 0) {
        return (
            <div className="container mx-auto p-6">
                <div className="text-center py-20">
                    <p className="text-gray-500">Loading your favorites...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6 max-w-6xl">
            {/* Header */}
            <div className="mb-6">
                <div className="flex items-center gap-4 mb-2">
                    <a
                        href="/reports"
                        className="text-gray-600 hover:text-gray-900 transition-colors"
                    >
                        <ChevronLeft size={24} />
                    </a>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Star size={28} className="text-yellow-500" fill="currentColor" />
                        Your Favorites
                    </h1>
                </div>
                <p className="text-gray-600 ml-10">
                    Quick access to your starred reports
                </p>
            </div>

            {/* Favorites Grid */}
            {favorites.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                    <Star size={64} className="mx-auto text-gray-300 mb-4" />
                    <h2 className="text-xl font-semibold text-gray-900 mb-2">
                        No favorites yet
                    </h2>
                    <p className="text-gray-600 mb-6">
                        Start adding reports to your favorites for quick access
                    </p>
                    <a
                        href="/reports"
                        className="inline-block px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                        Browse Reports
                    </a>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {favorites.map(({ report, favoritedAt }) => (
                            <div
                                key={report.id}
                                className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow"
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <h3 className="font-semibold text-gray-900 flex-1 pr-2">
                                        {report.name}
                                    </h3>
                                    <FavoriteButton
                                        reportId={report.id}
                                        onToggle={(favorited) => {
                                            if (!favorited) {
                                                setFavorites(prev =>
                                                    prev.filter(f => f.report.id !== report.id)
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                {report.description && (
                                    <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                                        {report.description}
                                    </p>
                                )}

                                <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                                    <span>Added {formatDate(favoritedAt)}</span>
                                    <span className="capitalize">{report.chart}</span>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        onClick={() => window.location.href = `/reports/${report.id}/run`}
                                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                                    >
                                        <Play size={16} />
                                        Run
                                    </button>
                                    <button
                                        onClick={() => handleRemoveFavorite(report.id)}
                                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                                        title="Remove from favorites"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 mt-8">
                            <button
                                onClick={() => setPage(p => Math.max(0, p - 1))}
                                disabled={page === 0}
                                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                            >
                                Previous
                            </button>
                            <span className="px-4 py-2 text-gray-700">
                                Page {page + 1} of {totalPages}
                            </span>
                            <button
                                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                                disabled={page >= totalPages - 1}
                                className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / 86400000);

    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;

    return date.toLocaleDateString();
}
