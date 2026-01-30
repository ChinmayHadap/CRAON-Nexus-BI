import React, { useEffect } from 'react';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

export default function Toast({ message, type = 'info', onClose, duration = 3000 }) {
    useEffect(() => {
        if (duration > 0) {
            const timer = setTimeout(onClose, duration);
            return () => clearTimeout(timer);
        }
    }, [duration, onClose]);

    const icons = {
        success: <CheckCircle size={20} className="text-green-600" />,
        error: <XCircle size={20} className="text-red-600" />,
        info: <Info size={20} className="text-blue-600" />
    };

    const bgColors = {
        success: 'bg-green-50 border-green-200',
        error: 'bg-red-50 border-red-200',
        info: 'bg-blue-50 border-blue-200'
    };

    return (
        <div
            className={`fixed bottom-4 right-4 flex items-center gap-3 p-4 rounded-lg border shadow-lg ${bgColors[type]} animate-slide-in z-50`}
            style={{ minWidth: '300px', maxWidth: '500px' }}
        >
            {icons[type]}
            <span className="flex-1 text-gray-900">{message}</span>
            <button
                onClick={onClose}
                className="text-gray-500 hover:text-gray-700"
            >
                <X size={16} />
            </button>
        </div>
    );
}
