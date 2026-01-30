import React, { useState, useEffect, useRef } from 'react';
import { X, CheckCheck } from 'lucide-react';
import { notificationApi } from '../api/notifications';

export default function NotificationDropdown({ isOpen, onClose, onNotificationRead }) {
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const dropdownRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            fetchNotifications();
        }
    }, [isOpen]);

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                onClose();
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [isOpen, onClose]);

    async function fetchNotifications() {
        try {
            setLoading(true);
            const data = await notificationApi.getNotifications({ page: 0, pageSize: 20 });
            setNotifications(data.notifications || data.data?.notifications || []);
        } catch (error) {
            console.error('Failed to fetch notifications:', error);
        } finally {
            setLoading(false);
        }
    }

    async function handleMarkAsRead(notificationId) {
        try {
            await notificationApi.markAsRead(notificationId);
            setNotifications(prev =>
                prev.map(n =>
                    n.id === notificationId ? { ...n, read_at: new Date() } : n
                )
            );
            onNotificationRead?.();
        } catch (error) {
            console.error('Failed to mark as read:', error);
        }
    }

    async function handleMarkAllAsRead() {
        try {
            await notificationApi.markAllAsRead();
            setNotifications(prev =>
                prev.map(n => ({ ...n, read_at: new Date() }))
            );
            onNotificationRead?.();
        } catch (error) {
            console.error('Failed to mark all as read:', error);
        }
    }

    if (!isOpen) return null;

    return (
        <div
            ref={dropdownRef}
            className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50 transform origin-top-right transition-all duration-200"
            style={{ top: '100%' }}
        >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50 rounded-t-lg">
                <h3 className="font-semibold text-gray-900">Notifications</h3>
                <div className="flex items-center gap-2">
                    {notifications.some(n => !n.read_at) && (
                        <button
                            onClick={handleMarkAllAsRead}
                            className="text-xs text-purple-600 hover:text-purple-700 flex items-center gap-1 font-medium px-2 py-1 rounded hover:bg-purple-100 transition-colors"
                        >
                            <CheckCheck size={14} />
                            Mark all read
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-200 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>
            </div>

            {/* Notifications List */}
            <div className="max-h-96 overflow-y-auto custom-scrollbar">
                {loading ? (
                    <div className="p-8 text-center text-gray-500">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-purple-500 border-t-transparent mb-2"></div>
                        <p>Loading notifications...</p>
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <div className="text-4xl mb-2">📭</div>
                        <p className="font-medium">No notifications</p>
                        <p className="text-sm mt-1 text-gray-400">You're all caught up!</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {notifications.map(notification => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onMarkAsRead={handleMarkAsRead}
                                onClose={onClose}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
                <div className="px-4 py-3 border-t border-gray-200 text-center bg-gray-50 rounded-b-lg">
                    <a
                        href="/notifications"
                        className="text-sm text-purple-600 hover:text-purple-700 font-medium hover:underline"
                        onClick={onClose}
                    >
                        View all notifications →
                    </a>
                </div>
            )}
        </div>
    );
}

function NotificationItem({ notification, onMarkAsRead, onClose }) {
    const isUnread = !notification.read_at;

    function handleClick() {
        if (isUnread) {
            onMarkAsRead(notification.id);
        }
        if (notification.link) {
            // Check if link is internal (starts with /) or absolute
            if (notification.link.startsWith('/')) {
                // Use window.location for now, or could use navigate if imported
                window.location.href = notification.link;
            } else {
                window.location.href = notification.link;
            }
            onClose();
        }
    }

    const typeIcons = {
        report_complete: '📊',
        export_ready: '📥',
        report_shared: '🔗',
        scheduled_failed: '⚠️'
    };

    const icon = typeIcons[notification.type] || '🔔';

    return (
        <div
            className={`px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors ${isUnread ? 'bg-purple-50 border-l-4 border-purple-500' : 'border-l-4 border-transparent'
                }`}
            onClick={handleClick}
        >
            <div className="flex items-start gap-3">
                <span className="text-xl flex-shrink-0 mt-0.5">{icon}</span>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm ${isUnread ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                            {notification.title}
                        </p>
                        {isUnread && (
                            <span className="w-2 h-2 bg-purple-600 rounded-full flex-shrink-0 mt-1.5 animate-pulse"></span>
                        )}
                    </div>
                    <p className="text-sm text-gray-600 mt-0.5 line-clamp-2 leading-snug">
                        {notification.message}
                    </p>
                    <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
                        {formatTimestamp(notification.created_at)}
                    </p>
                </div>
            </div>
        </div>
    );
}

function formatTimestamp(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
}

