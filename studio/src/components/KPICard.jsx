import React from 'react'
import './KPICard.css'
import { formatCompact, formatCurrency, formatNumber, formatPercentage } from '../utils/formatters'

const KPICard = ({
    title,
    value,
    format = 'number',
    trend = null,
    comparisonLabel = '',
    icon = '📊'
}) => {
    // Format the main value
    let formattedValue = value
    if (format === 'currency') {
        formattedValue = formatCompact(value)
    } else if (format === 'percentage') {
        formattedValue = formatPercentage(value, 1)
    } else if (format === 'number') {
        formattedValue = formatNumber(value)
    }

    // Determine trend styling
    const trendPositive = trend !== null && trend > 0
    const trendNegative = trend !== null && trend < 0
    const trendClass = trendPositive ? 'trend-positive' : trendNegative ? 'trend-negative' : ''

    return (
        <div className="kpi-card bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200 border border-gray-100 flex flex-col justify-between h-full relative overflow-hidden group">
            {/* Decorative background gradient accent */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-purple-50 to-purple-100 rounded-bl-full -mr-4 -mt-4 opacity-50 group-hover:scale-110 transition-transform"></div>

            <div className="kpi-header flex justify-between items-start mb-2 relative z-10">
                <div className="kpi-icon p-2 bg-purple-50 rounded-lg text-xl">{icon}</div>
                {trend !== null && (
                    <div className={`flex items-center text-sm font-medium px-2 py-0.5 rounded-full ${trendClass === 'trend-positive' ? 'bg-green-100 text-green-700' : trendClass === 'trend-negative' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                        <span className="mr-1">{trendPositive ? '↑' : trendNegative ? '↓' : '→'}</span>
                        {Math.abs(trend).toFixed(1)}%
                    </div>
                )}
            </div>

            <div className="relative z-10">
                <h3 className="text-gray-500 text-sm font-medium uppercase tracking-wide mb-1">{title}</h3>
                <div className="text-2xl font-bold text-gray-900">{formattedValue}</div>
                {comparisonLabel && <div className="text-xs text-gray-400 mt-1">{comparisonLabel}</div>}
            </div>
        </div>
    )
}

export default KPICard
