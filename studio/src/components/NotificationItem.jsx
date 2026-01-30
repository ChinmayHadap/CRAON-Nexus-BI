import React from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
    CheckCircle,
    AlertCircle,
    Info,
    AlertTriangle,
    X
} from 'lucide-react';

const NotificationItem = ({ notification, onMarkAsRead, onDelete }) => {
    const getSeverityIcon = (severity) => {
        switch (severity) {
            case 'SUCCESS': return <CheckCircle className="icon-success" />;
            case 'ERROR': return <AlertCircle className="icon-error" />;
            case 'WARNING': return <AlertTriangle className="icon-warning" />;
            default: return <Info className="icon-info" />;
        }
    };

    const handleClick = () => {
        if (!notification.is_read) {
            onMarkAsRead(notification.id);
        }
        if (notification.action_url) {
            window.location.href = notification.action_url;
        }
    };

    const handleDelete = (e) => {
        e.stopPropagation();
        onDelete(notification.id);
    };

    return (
        <div
            className={`notification-item ${!notification.is_read ? 'unread' : ''}`}
            onClick={handleClick}
        >
            <div className="notification-icon">
                {getSeverityIcon(notification.severity)}
            </div>

            <div className="notification-content">
                <div className="notification-title">{notification.title}</div>
                <div className="notification-message">{notification.message}</div>
                <div className="notification-time">
                    {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                </div>
                {notification.action_label && (
                    <button className="notification-action">
                        {notification.action_label}
                    </button>
                )}
            </div>

            <button
                className="notification-delete"
                onClick={handleDelete}
                aria-label="Delete notification"
            >
                <X size={16} />
            </button>
        </div>
    );
};

export default NotificationItem;
