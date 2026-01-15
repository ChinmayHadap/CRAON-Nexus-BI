import { useState } from 'react'
import { Bar, Line, Pie, Doughnut } from 'react-chartjs-2'
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
} from 'chart.js'

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
)

export function DashboardTile({
    widgetId,
    title,
    visualType,
    data,
    timestamp,
    onEdit,
    onRemove,
    onRefresh,
    onExport,
    onTitleClick,
    onDrillDown
}) {
    const [menuOpen, setMenuOpen] = useState(false)

    const renderChart = () => {
        if (!data || (visualType !== 'table' && (!data.labels || !data.datasets))) {
            return <div className="text-gray-500 text-center py-8">No data available</div>
        }

        const chartOptions = {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        padding: 8,
                        font: { size: 11 }
                    }
                },
                title: { display: false }
            },
            scales: visualType === 'bar' || visualType === 'line' ? {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function (value) {
                            return '₹' + value.toLocaleString()
                        }
                    }
                }
            } : undefined,
            onClick: (event, elements) => {
                if (!elements || elements.length === 0 || !onDrillDown) return

                const index = elements[0].index
                const label = data.labels[index]

                // Heuristic inference (same as ChartView)
                let filterKey = null
                if (['PUNE', 'MUMBAI', 'NAGPUR', 'DELHI', 'BANGALORE'].includes(label.toUpperCase())) {
                    filterKey = 'branch' // lowercase for dashboard slicers
                } else if (label.match(/\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}/)) {
                    filterKey = 'gstin'
                } else if (Date.parse(label)) {
                    filterKey = 'date'
                }

                onDrillDown({ label, index, probableKey: filterKey })
            }
        }

        switch (visualType) {
            case 'bar':
                return <Bar data={data} options={chartOptions} />
            case 'line':
                return <Line data={data} options={chartOptions} />
            case 'pie':
                return <Pie data={data} options={chartOptions} />
            case 'donut':
                return <Doughnut data={data} options={chartOptions} />
            case 'table':
                return <SimpleTable rows={data.rows || []} />
            default:
                return <div className="text-gray-500">Unsupported chart type: {visualType}</div>
        }
    }

    return (
        <div className="dashboard-tile bg-white rounded-lg shadow-md p-4 hover:shadow-lg transition relative">
            {/* Header */}
            <div className="flex justify-between items-start mb-3">
                <h3
                    className="text-lg font-semibold cursor-pointer hover:text-purple-600 flex-1"
                    onClick={onTitleClick}
                    title="Click to view full report"
                >
                    {title}
                </h3>

                <div className="relative">
                    <button
                        onClick={() => setMenuOpen(!menuOpen)}
                        className="text-gray-500 hover:text-gray-700 px-2 py-1 text-xl leading-none"
                        title="Actions"
                    >
                        ⋮
                    </button>

                    {menuOpen && (
                        <>
                            <div
                                className="fixed inset-0 z-10"
                                onClick={() => setMenuOpen(false)}
                            />
                            <div className="absolute right-0 mt-2 bg-white shadow-lg rounded-md py-1 z-20 min-w-[140px]">
                                <button
                                    onClick={() => { onEdit(); setMenuOpen(false); }}
                                    className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                >
                                    ✏️ Edit
                                </button>
                                <button
                                    onClick={() => { onRefresh(); setMenuOpen(false); }}
                                    className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                >
                                    🔄 Refresh
                                </button>
                                <button
                                    onClick={() => { onExport('csv'); setMenuOpen(false); }}
                                    className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                >
                                    📄 Export CSV
                                </button>
                                <button
                                    onClick={() => { onExport('xlsx'); setMenuOpen(false); }}
                                    className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                                >
                                    📊 Export XLSX
                                </button>
                                <div className="border-t my-1" />
                                <button
                                    onClick={() => { onRemove(); setMenuOpen(false); }}
                                    className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                                >
                                    🗑️ Remove
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Chart */}
            <div className="chart-container" style={{ height: '250px' }}>
                {renderChart()}
            </div>

            {/* Footer */}
            <div className="mt-2 text-xs text-gray-500 flex justify-between items-center">
                <span>Last updated: {new Date(timestamp).toLocaleTimeString()}</span>
                <span className="text-gray-400">ID: {widgetId}</span>
            </div>
        </div>
    )
}

// Simple table component for table visualizations
function SimpleTable({ rows }) {
    if (!rows || rows.length === 0) {
        return <div className="text-gray-500 text-center py-4">No data</div>
    }

    const cols = Object.keys(rows[0])
    const displayRows = rows.slice(0, 5) // Show first 5 rows only

    return (
        <div className="overflow-auto" style={{ maxHeight: '220px' }}>
            <table className="min-w-full text-xs">
                <thead className="bg-gray-50 sticky top-0">
                    <tr>
                        {cols.map(col => (
                            <th key={col} className="px-2 py-1 text-left font-semibold text-gray-700">
                                {col}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {displayRows.map((row, idx) => (
                        <tr key={idx} className="border-t hover:bg-gray-50">
                            {cols.map(col => (
                                <td key={col} className="px-2 py-1 text-gray-600">
                                    {row[col]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            {rows.length > 5 && (
                <div className="text-center text-gray-500 py-2 text-xs">
                    Showing 5 of {rows.length} rows
                </div>
            )}
        </div>
    )
}
