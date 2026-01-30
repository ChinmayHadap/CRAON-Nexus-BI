import React from 'react';
import { Bell } from 'lucide-react';

export default function NotificationBell() {
    // Temporarily disabled to stop 500 errors
    return (
        <div className="relative">
            <button
                className="relative p-2 text-gray-400 cursor-not-allowed"
                aria-label="Notifications (disabled)"
                disabled
                title="Notifications temporarily disabled"
            >
                <Bell size={20} />
            </button>
        </div>
    );
}
