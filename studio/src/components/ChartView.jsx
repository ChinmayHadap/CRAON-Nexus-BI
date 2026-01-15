import React from 'react'
import { Line, Bar, Pie, Doughnut, Radar, Scatter } from 'react-chartjs-2'
import {
    Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
    BarElement, ArcElement, RadialLinearScale, Filler, Tooltip, Legend
} from 'chart.js'
import { formatCurrency, formatPercentage, formatNumber, formatDate } from '../utils/formatters'
import KPICard from './KPICard'
import GaugeChart from './GaugeChart'
import FunnelChart from './FunnelChart'
import PivotTable from './PivotTable'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, RadialLinearScale, Filler, Tooltip, Legend)

// Helper functions for safe column resolution and value conversion
const resolveKey = (wantedKey, keys) => {
    if (!wantedKey) return null
    const w = String(wantedKey).trim()
    if (!w) return null
    if (keys.includes(w)) return w
    const wl = w.toLowerCase()
    return keys.find(k => k.toLowerCase() === wl) || null
}

const safeLabel = (v) => {
    if (v === null || v === undefined) return ''
    return String(v)
}

const toNumber = (v) => {
    if (v === null || v === undefined || v === '') return 0
    const n = Number(String(v).replace(/,/g, ''))
    return Number.isFinite(n) ? n : 0
}

function ChartView({ chart, rows, onDrillDown, visualConfig = {} }) {
    if (!rows.length) return <div className="text-gray-500 py-4">Run the report to see a chart.</div>

    // Pivot Table
    if (chart === 'pivot') {
        return <PivotTable data={rows} config={visualConfig} />
    }

    // KPI Card - show single aggregate value
    if (chart === 'kpi') {
        const firstRow = rows[0]
        const numericColumns = Object.keys(firstRow).filter(key => typeof firstRow[key] === 'number')
        const valueColumn = numericColumns[0] || Object.keys(firstRow)[0]
        const totalValue = rows.reduce((sum, row) => sum + (Number(row[valueColumn]) || 0), 0)
        const kpiFmt = visualConfig.formatting?.[valueColumn] || 'currency'

        return (
            <div className="flex justify-center">
                <KPICard
                    title={valueColumn}
                    value={totalValue}
                    format={kpiFmt}
                    icon="💰"
                />
            </div>
        )
    }

    // Gauge Chart
    if (chart === 'gauge') {
        const firstRow = rows[0]
        const numericColumns = Object.keys(firstRow).filter(key => typeof firstRow[key] === 'number')
        const valueColumn = numericColumns[0] || Object.keys(firstRow)[0]
        const totalValue = rows.reduce((sum, row) => sum + (Number(row[valueColumn]) || 0), 0)
        const targetValue = 100 // Default, ideally from config

        return (
            <div className="flex justify-center">
                <GaugeChart
                    value={totalValue}
                    label={valueColumn}
                    max={targetValue}
                />
            </div>
        )
    }

    // Funnel Chart
    if (chart === 'funnel') {
        const catCol = Object.keys(rows[0]).find(k => typeof rows[0][k] === 'string') || Object.keys(rows[0])[0]
        const valCol = Object.keys(rows[0]).find(k => typeof rows[0][k] === 'number') || Object.keys(rows[0])[1]

        const funnelData = rows.map(r => ({
            label: String(r[catCol]),
            value: Number(r[valCol]) || 0
        }))

        return <FunnelChart data={funnelData} />
    }

    // Chart.js Preparation
    let labels = []
    let values = []
    const colorPalette = ['#7C3AED', '#6366F1', '#8B5CF6', '#A78BFA', '#C4B5FD', '#DDD6FE']

    // Use visualConfig xAxis/yAxis if provided, otherwise auto-detect
    const keys = Object.keys(rows[0] || {})
    const xAxisCol = resolveKey(visualConfig?.xAxis, keys)
    const yAxisCol = resolveKey(visualConfig?.yAxis, keys)

    if (chart === 'line' || chart === 'area') {
        const xCol = xAxisCol || Object.keys(rows[0]).find(k => k.toLowerCase().includes('day') || k.toLowerCase().includes('date')) || Object.keys(rows[0])[0]
        const yCol = yAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'number') || Object.keys(rows[0])[1]
        labels = rows.map(r => safeLabel(r?.[xCol]))
        values = rows.map(r => toNumber(r?.[yCol]))
    } else if (chart === 'pie' || chart === 'donut') {
        const categoryCol = xAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'string') || Object.keys(rows[0])[0]
        const valueCol = yAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'number') || Object.keys(rows[0])[1]
        const aggregated = {}
        rows.forEach(row => {
            const category = safeLabel(row?.[categoryCol]) || '(blank)'
            aggregated[category] = (aggregated[category] || 0) + toNumber(row?.[valueCol])
        })
        labels = Object.keys(aggregated)
        values = Object.values(aggregated)
    } else if (chart === 'radar') {
        const categoryCol = xAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'string') || Object.keys(rows[0])[0]
        const valueCol = yAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'number') || Object.keys(rows[0])[1]
        labels = rows.map(r => safeLabel(r?.[categoryCol]))
        values = rows.map(r => toNumber(r?.[valueCol]))
    } else if (chart === 'scatter') {
        const numCols = Object.keys(rows[0]).filter(k => typeof rows[0][k] === 'number')
        if (numCols.length >= 2) {
            const xCol = xAxisCol || numCols[0]
            const yCol = yAxisCol || numCols[1]
            values = rows.map(r => ({
                x: Number(r[xCol]),
                y: Number(r[yCol])
            }))
        }
    } else {
        // Bar (Vertical, Horizontal, Stacked)
        const categoryCol = xAxisCol || Object.keys(rows[0]).find(k => k.toLowerCase().includes('branch') || typeof rows[0][k] === 'string') || Object.keys(rows[0])[0]
        const valueCol = yAxisCol || Object.keys(rows[0]).find(k => typeof rows[0][k] === 'number') || Object.keys(rows[0])[1]
        labels = rows.map(r => safeLabel(r?.[categoryCol]))
        values = rows.map(r => toNumber(r?.[valueCol]))
    }

    const data = {
        labels,
        datasets: [{
            label: 'Values',
            data: values,
            backgroundColor: (chart === 'pie' || chart === 'donut' || chart === 'radar') ? colorPalette :
                chart === 'area' ? 'rgba(124, 58, 237, 0.2)' : '#7C3AED',
            borderColor: chart === 'area' ? '#7C3AED' : (chart === 'pie' || chart === 'donut') ? colorPalette : '#7C3AED',
            fill: chart === 'area' || chart === 'radar',
            pointBackgroundColor: chart === 'scatter' ? '#7C3AED' : undefined
        }]
    }

    const options = {
        indexAxis: chart === 'horizontal-bar' ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            tooltip: {
                callbacks: {
                    label: function (context) {
                        let label = context.dataset.label || '';
                        if (label) label += ': ';
                        if (context.parsed.y !== null) return label + formatNumber(context.parsed.y);
                        return label + context.raw;
                    }
                }
            }
        },
        scales: chart === 'stacked-bar' ? {
            x: { stacked: true },
            y: { stacked: true }
        } : (chart === 'radar' ? {
            r: { angleLines: { display: true }, suggestedMin: 0 }
        } : {}),
        onClick: (event, elements) => {
            if (!elements.length || !onDrillDown) return
            const index = elements[0].index
            const label = labels[index] || ''
            onDrillDown(label)
        }
    }

    if (chart === 'pie') return <Pie data={data} options={options} />
    if (chart === 'donut') return <Doughnut data={data} options={options} />
    if (chart === 'line' || chart === 'area') return <Line data={data} options={options} />
    if (chart === 'radar') return <Radar data={data} options={options} />
    if (chart === 'scatter') return <Scatter data={data} options={options} />

    return <Bar data={data} options={options} />
}

export default ChartView
