import React, { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import { favoritesApi } from '../api/favorites';
import { useToast } from '../hooks/useToast';
import Toast from './Toast';

// Component to toggle report favorite status
const FavoriteButton = ({ reportId, initialIsFavorite = false, onToggle }) => {
    const [isFavorite, setIsFavorite] = useState(initialIsFavorite);
    const [loading, setLoading] = useState(false);
    const { toasts, showToast, removeToast } = useToast();

    // Sync state if prop changes (e.g. from parent re-fetch)
    useEffect(() => {
        setIsFavorite(initialIsFavorite);
    }, [initialIsFavorite]);

    const toggleFavorite = async (e) => {
        if (e) e.stopPropagation(); // Prevent card click
        if (loading) return;

        setLoading(true);
        // Optimistic update
        const previousState = isFavorite;
        const newState = !isFavorite;
        setIsFavorite(newState);
        if (onToggle) onToggle(newState);

        try {
            if (previousState) {
                // Was favorite, so remove
                await favoritesApi.removeFavorite(reportId);
                showToast({ message: 'Removed from favorites', type: 'info' });
            } else {
                // Was not favorite, so add
                await favoritesApi.addFavorite(reportId);
                showToast({ message: 'Added to favorites', type: 'success' });
            }
        } catch (error) {
            console.error('Failed to toggle favorite:', error);
            // Revert on error
            setIsFavorite(previousState);
            if (onToggle) onToggle(previousState);

            showToast({
                message: 'Failed to update favorite. Please try again.',
                type: 'error'
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <button
                onClick={toggleFavorite}
                disabled={loading}
                className={`p-1.5 rounded-full hover:bg-gray-100 transition-colors ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
                <Star
                    size={20}
                    className={`transition-colors ${isFavorite ? 'fill-yellow-400 text-yellow-400' : 'text-gray-400 hover:text-yellow-400'}`}
                />
            </button>
            {toasts.map(toast => (
                <Toast
                    key={toast.id}
                    message={toast.message}
                    type={toast.type}
                    duration={toast.duration}
                    onClose={() => removeToast(toast.id)}
                />
            ))}
        </>
    );
};

export default FavoriteButton;
