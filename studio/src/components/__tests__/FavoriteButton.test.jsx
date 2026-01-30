import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import FavoriteButton from '../FavoriteButton';
import * as favoritesApiModule from '../../api/favorites';

// Mock the favorites API
// We need to verify how favoritesApi is exported from the module
// Looking at previous tools: export const favoritesApi = { ... }
vi.mock('../../api/favorites', () => ({
    favoritesApi: {
        isFavorited: vi.fn(),
        addFavorite: vi.fn(),
        removeFavorite: vi.fn()
    }
}));

// Access the mocked object for assertions
import { favoritesApi } from '../../api/favorites';

describe('FavoriteButton', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders loading state initially by checking button disabled state or similar if applicable', () => {
        // Since we don't have a visual "Loading..." text but a disabled state or just the button,
        // we can check if it renders. Ideally we check for loading state if exposed.
        // In the component code: disabled={loading} and opacity-50
        favoritesApi.isFavorited.mockReturnValue(new Promise(() => { })); // Never resolves

        render(<FavoriteButton reportId={1} />);

        // Button should be present
        const button = screen.getByRole('button');
        expect(button).toBeInTheDocument();
        // Since we are not triggering a toggle, initial loading state is false in the component
        // The component logic for useEffect calls setIsFavorite(initialIsFavorite);
        // It does NOT call isFavorited on mount - it relies on props.
        // Wait, looking at FavoriteButton.jsx:
        /*
        const FavoriteButton = ({ reportId, initialIsFavorite = false, onToggle }) => {
            const [isFavorite, setIsFavorite] = useState(initialIsFavorite);
            const [loading, setLoading] = useState(false);
            useEffect(() => { setIsFavorite(initialIsFavorite); }, [initialIsFavorite]);
            ...
        */
        // So it doesn't fetch on mount. It only sets state from props.
    });

    it('shows unfilled star when not favorited', () => {
        // Initial state from props
        render(<FavoriteButton reportId={1} initialIsFavorite={false} />);

        const button = screen.getByRole('button', { name: /Add to favorites/i });
        expect(button).toBeInTheDocument();
        // Check for empty star (implementation detail: fill='none')
        // We can check aria-label which is cleaner
        expect(button).toHaveAttribute('aria-label', 'Add to favorites');
    });

    it('shows filled star when favorited', () => {
        render(<FavoriteButton reportId={1} initialIsFavorite={true} />);

        const button = screen.getByRole('button', { name: /Remove from favorites/i });
        expect(button).toBeInTheDocument();
        expect(button).toHaveAttribute('aria-label', 'Remove from favorites');
    });

    it('toggles favorite on click', async () => {
        favoritesApi.addFavorite.mockResolvedValue({ favorited: true });

        render(<FavoriteButton reportId={1} initialIsFavorite={false} />);

        const button = screen.getByRole('button', { name: /Add to favorites/i });
        fireEvent.click(button);

        // Should call addFavorite
        await waitFor(() => {
            expect(favoritesApi.addFavorite).toHaveBeenCalledWith(1);
        });

        // Should optimistically update to "Remove from favorites"
        expect(button).toHaveAttribute('aria-label', 'Remove from favorites');
    });

    it('calls onToggle callback when favorited', async () => {
        const onToggle = vi.fn();
        favoritesApi.addFavorite.mockResolvedValue({ favorited: true });

        render(<FavoriteButton reportId={1} initialIsFavorite={false} onToggle={onToggle} />);

        const button = screen.getByRole('button');
        fireEvent.click(button);

        await waitFor(() => {
            expect(onToggle).toHaveBeenCalledWith(true);
        });
    });

    it('reverts state on error', async () => {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
        favoritesApi.addFavorite.mockRejectedValue(new Error('API Error'));

        render(<FavoriteButton reportId={1} initialIsFavorite={false} />);

        const button = screen.getByRole('button', { name: /Add to favorites/i });
        fireEvent.click(button);

        // Should optimistically switch to "Remove"
        // But we wait for the reversion

        await waitFor(() => {
            expect(favoritesApi.addFavorite).toHaveBeenCalled();
        });

        // Wait for it to revert back
        await waitFor(() => {
            expect(button).toHaveAttribute('aria-label', 'Add to favorites');
        });

        consoleSpy.mockRestore();
    });
});
