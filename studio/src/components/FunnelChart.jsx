import React from 'react'

const FunnelChart = ({ data = [] }) => {
    // Expected data format: [{ label: 'Stage', value: 100 }]
    if (!data || data.length === 0) return <div className="text-center text-gray-400 p-4">No data for funnel</div>

    // Sort descending usually, but trust input order or sort? Let's sort to ensure funnel shape.
    const sortedData = [...data].sort((a, b) => b.value - a.value)
    const maxValue = sortedData[0].value

    return (
        <div className="flex flex-col items-center justify-center p-4 w-full max-w-lg mx-auto">
            {sortedData.map((item, index) => {
                const widthPercent = (item.value / maxValue) * 100
                const colors = ['bg-purple-600', 'bg-purple-500', 'bg-purple-400', 'bg-purple-300', 'bg-purple-200', 'bg-purple-100']
                const color = colors[index % colors.length]

                return (
                    <div key={index} className="w-full flex items-center mb-1 group relative">
                        {/* Label Left */}
                        <div className="w-1/3 text-right pr-4 text-xs font-medium text-gray-600 truncate">
                            {item.label}
                        </div>

                        {/* Funnel Bar */}
                        <div className="w-2/3 flex justify-center">
                            <div
                                className={`h-8 ${color} transition-all duration-500 ease-out flex items-center justify-center text-white text-xs font-bold shadow-sm relative`}
                                style={{
                                    width: `${widthPercent}%`,
                                    clipPath: 'polygon(0 0, 100% 0, 95% 100%, 5% 100%)' // Trapezoid effect logic is tricky with width %
                                    // Simpler: Just centered bars (Tornado chart style) looks like a funnel 
                                    // Or use actual trapezoids but they don't stack perfectly without rigorous math.
                                    // Fallback: Rounded bars centered.
                                }}
                            >
                                <span className="drop-shadow-md">{item.value}</span>

                                {/* Tooltip */}
                                <div className="absolute bottom-full mb-1 hidden group-hover:block bg-gray-800 text-white text-xs px-2 py-1 rounded z-10 whitespace-nowrap">
                                    {item.label}: {item.value} ({((item.value / maxValue) * 100).toFixed(1)}%)
                                </div>
                            </div>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

export default FunnelChart
