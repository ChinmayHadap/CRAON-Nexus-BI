import React from 'react'

/**
 * Date Range Picker Component
 * @param {string} fromDate - ISO date string YYYY-MM-DD
 * @param {string} toDate - ISO date string YYYY-MM-DD
 * @param {Function} onChange - Callback({ from, to })
 */
export default function DateRangePicker({ fromDate, toDate, onChange }) {

    const shortcuts = [
        { label: 'Today', days: 0 },
        {
            label: 'Yesterday', custom: true, fn: () => {
                const d = new Date()
                d.setDate(d.getDate() - 1)
                return [d.toISOString().slice(0, 10), d.toISOString().slice(0, 10)]
            }
        },
        { label: 'Last 7 Days', days: 7 },
        { label: 'Last 30 Days', days: 30 },
        {
            label: 'This Month', custom: true, fn: () => {
                const d = new Date()
                const start = new Date(d.getFullYear(), d.getMonth(), 1)
                const end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
                return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)]
            }
        },
        {
            label: 'Last Month', custom: true, fn: () => {
                const d = new Date()
                const start = new Date(d.getFullYear(), d.getMonth() - 1, 1)
                const end = new Date(d.getFullYear(), d.getMonth(), 0)
                return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)]
            }
        },
    ]

    const applyShortcut = (shortcut) => {
        if (shortcut.custom) {
            const [f, t] = shortcut.fn()
            onChange({ from: f, to: t })
        } else {
            const end = new Date()
            const start = new Date()
            start.setDate(end.getDate() - (shortcut.days === 0 ? 0 : shortcut.days - 1)) // 7 days includes today
            onChange({
                from: start.toISOString().slice(0, 10),
                to: end.toISOString().slice(0, 10)
            })
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
                <div>
                    <label className="block text-xs text-gray-500 mb-1">From</label>
                    <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => onChange({ from: e.target.value, to: toDate })}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                    />
                </div>
                <div>
                    <label className="block text-xs text-gray-500 mb-1">To</label>
                    <input
                        type="date"
                        value={toDate}
                        onChange={(e) => onChange({ from: fromDate, to: e.target.value })}
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-sm"
                    />
                </div>
            </div>

            <div className="flex flex-wrap gap-1 mt-1">
                {shortcuts.map(s => (
                    <button
                        key={s.label}
                        onClick={() => applyShortcut(s)}
                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 rounded"
                    >
                        {s.label}
                    </button>
                ))}
            </div>
        </div>
    )
}
