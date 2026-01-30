import React, { useState, useEffect } from 'react';
import { notificationApi } from '../api/notifications';

const NotificationPreferences = () => {
    const [preferences, setPreferences] = useState({
        email_enabled: true,
        in_app_enabled: true,
        frequency: 'IMMEDIATE',
        preferences: {}
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchPreferences();
    }, []);

    const fetchPreferences = async () => {
        try {
            const response = await notificationApi.getPreferences();
            if (response.data && response.data.preferences) {
                setPreferences(response.data.preferences);
            }
        } catch (error) {
            console.error('Failed to fetch preferences:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const response = await notificationApi.updatePreferences({
                emailEnabled: preferences.email_enabled,
                inAppEnabled: preferences.in_app_enabled,
                eventPreferences: preferences.preferences,
                frequency: preferences.frequency
            });
            if (response.success) {
                alert('Preferences saved successfully');
            } else {
                alert('Failed to save preferences: ' + (response.error || 'Unknown error'));
            }
        } catch (error) {
            console.error('Failed to save preferences:', error);
            alert('Failed to save preferences');
        } finally {
            setSaving(false);
        }
    };

    const toggleEventPreference = (eventType) => {
        setPreferences({
            ...preferences,
            preferences: {
                ...preferences.preferences,
                [eventType]: !preferences.preferences[eventType]
            }
        });
    };

    if (loading) return <div>Loading...</div>;

    return (
        <div className="notification-preferences p-6 max-w-2xl mx-auto bg-white rounded-lg shadow">
            <h2 className="text-2xl font-bold mb-6">Notification Preferences</h2>

            <section className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Channels</h3>
                <div className="space-y-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            checked={preferences.in_app_enabled}
                            onChange={(e) => setPreferences({
                                ...preferences,
                                in_app_enabled: e.target.checked
                            })}
                        />
                        In-app notifications
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            checked={preferences.email_enabled}
                            onChange={(e) => setPreferences({
                                ...preferences,
                                email_enabled: e.target.checked
                            })}
                        />
                        Email notifications
                    </label>
                </div>
            </section>

            <section className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Frequency</h3>
                <select
                    className="w-full md:w-64 p-2 border border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    value={preferences.frequency}
                    onChange={(e) => setPreferences({
                        ...preferences,
                        frequency: e.target.value
                    })}
                >
                    <option value="IMMEDIATE">Immediate</option>
                    <option value="HOURLY">Hourly digest</option>
                    <option value="DAILY">Daily digest</option>
                    <option value="WEEKLY">Weekly digest</option>
                </select>
            </section>

            <section className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Event Types</h3>
                <div className="space-y-2">
                    {Object.entries(preferences.preferences || {}).map(([eventType, enabled]) => (
                        <label key={eventType} className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={enabled}
                                onChange={() => toggleEventPreference(eventType)}
                            />
                            <span className="capitalize">{eventType.replace(/_/g, ' ').toLowerCase()}</span>
                        </label>
                    ))}
                </div>
            </section>

            <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                {saving ? 'Saving...' : 'Save Preferences'}
            </button>
        </div>
    );
};

export default NotificationPreferences;
