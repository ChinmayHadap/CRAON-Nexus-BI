import React from 'react'

const GaugeChart = ({ value, min = 0, max = 100, label = 'Performance', units = '%' }) => {
    // Normalize value
    const val = Math.max(min, Math.min(max, value))
    const range = max - min
    const percentage = (val - min) / range

    // SVG Geometry
    const radius = 80
    const stroke = 15
    const normalizedRadius = radius - stroke * 2
    const circumference = normalizedRadius * 2 * Math.PI
    // Semi-circle gauge (180 degrees)
    const strokeDasharray = `${circumference} ${circumference}`
    // Offset for 180 degree arc: half circumference is visible. 
    // Actually for a semi-circle gauge usually we stroke dashoffset based on value.
    // Simpler approach: Regular SVG path for arc.

    // Calculate color based on percentage
    const getColor = (p) => {
        if (p < 0.33) return '#EF4444' // Red
        if (p < 0.66) return '#F59E0B' // Yellow
        return '#10B981' // Green
    }

    const angle = percentage * 180

    return (
        <div className="flex flex-col items-center justify-center p-4">
            <div className="relative w-48 h-24 overflow-hidden mb-2">
                {/* Background Arc */}
                <div className="absolute top-0 left-0 w-48 h-48 rounded-full border-[15px] border-gray-200 border-b-0 box-border"></div>

                {/* Needle (CSS Rotation) */}
                <div
                    className="absolute bottom-0 left-1/2 w-full h-[15px] origin-bottom transform -translate-x-1/2 transition-transform duration-1000 ease-out"
                    style={{
                        transform: `translateX(-50%) rotate(${angle - 90}deg)`,
                        bottom: '0px'
                    }}
                >
                    {/* Needle Line */}
                    <div className="w-1 h-24 bg-gray-800 mx-auto rounded-t-full relative top-2"></div>
                    <div className="w-4 h-4 bg-gray-800 rounded-full absolute bottom-0 left-1/2 -translate-x-1/2"></div>
                </div>

                {/* Value Arc (Simplified CSS Conic Gradient or SVG preferred for precision, but simple background color approach for now) */}
                <div
                    className="absolute top-0 left-0 w-48 h-48 rounded-full border-[15px] border-transparent border-t-purple-600 border-r-purple-600 box-border"
                    style={{
                        transform: `rotate(${angle - 45 - 135}deg)`,
                        borderColor: getColor(percentage)
                    }}
                >
                    {/* This CSS arc hack is tricky. Let's use SVG for reliable arc. */}
                </div>
            </div>

            {/* SVG Implementation Replacement for reliability */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ position: 'relative', top: '-110px' }}>
                {/* Re-implementing with proper SVG below if this CSS hack is messy */}
            </div>

            <svg width="200" height="110" viewBox="0 0 200 110" className="overflow-visible">
                {/* Background Arc (Gray) */}
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#E5E7EB" strokeWidth="20" strokeLinecap="round" />

                {/* Value Arc (Colored) */}
                <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke={getColor(percentage)}
                    strokeWidth="20"
                    strokeLinecap="round"
                    strokeDasharray="251.2" // Circumference of semi-circle (PI * 80 ~= 251.2)
                    strokeDashoffset={251.2 * (1 - percentage)}
                    className="transition-all duration-1000 ease-out"
                />

                {/* Text Value */}
                <text x="100" y="85" textAnchor="middle" fontSize="28" fontWeight="bold" fill="#374151">
                    {Math.round(val)}
                    <tspan fontSize="14" fill="#6B7280" dx="2">{units}</tspan>
                </text>
                <text x="100" y="105" textAnchor="middle" fontSize="12" fill="#9CA3AF" textTransform="uppercase">
                    {label}
                </text>
            </svg>
        </div>
    )
}

export default GaugeChart
