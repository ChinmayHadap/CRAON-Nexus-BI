import React, { useEffect, useState } from 'react'
import './ChartCustomizer.css'

const COLOR_THEMES = {
    purple: { name: 'Purple', colors: ['#7C3AED', '#6366F1', '#8B5CF6', '#A78BFA', '#C4B5FD'] },
    blue: { name: 'Blue', colors: ['#3B82F6', '#2563EB', '#60A5FA', '#93C5FD', '#DBEAFE'] },
    green: { name: 'Green', colors: ['#10B981', '#059669', '#34D399', '#6EE7B7', '#A7F3D0'] },
    orange: { name: 'Orange', colors: ['#F59E0B', '#D97706', '#FBBF24', '#FCD34D', '#FDE68A'] },
    red: { name: 'Red', colors: ['#EF4444', '#DC2626', '#F87171', '#FCA5A5', '#FEE2E2'] }
}

const ChartCustomizer = ({ config, onChange, availableColumns = [] }) => {
    const [showLegend, setShowLegend] = useState(config?.showLegend !== false)
    const [showDataLabels, setShowDataLabels] = useState(config?.showDataLabels || false)
    const [colorTheme, setColorTheme] = useState(config?.colorTheme || 'purple')
    const [chartTitle, setChartTitle] = useState(config?.chartTitle || '')
    const [xAxis, setXAxis] = useState(config?.xAxis || '')
    const [yAxis, setYAxis] = useState(config?.yAxis || '')

    // Sync internal state when config prop changes (e.g., loading saved report)
    useEffect(() => {
        setShowLegend(config?.showLegend !== false)
        setShowDataLabels(!!config?.showDataLabels)
        setColorTheme(config?.colorTheme || 'purple')
        setChartTitle(config?.chartTitle || '')
        setXAxis(config?.xAxis || '')
        setYAxis(config?.yAxis || '')
    }, [config])

    const handleChange = (updates) => {
        const newConfig = {
            showLegend,
            showDataLabels,
            colorTheme,
            chartTitle,
            xAxis,
            yAxis,
            ...updates
        }
        onChange(newConfig)
    }

    return (
        <div className="chart-customizer">
            <h4 className="customizer-title">Chart Customization</h4>

            <div className="customizer-field">
                <label>Chart Title</label>
                <input
                    type="text"
                    value={chartTitle}
                    onChange={(e) => {
                        setChartTitle(e.target.value)
                        handleChange({ chartTitle: e.target.value })
                    }}
                    placeholder="Optional chart title"
                    className="customizer-input"
                />
            </div>

            {/* X-Axis Column Selection */}
            {availableColumns.length > 0 && (
                <div className="customizer-field">
                    <label>X-Axis Column</label>
                    <select
                        value={xAxis}
                        onChange={(e) => {
                            setXAxis(e.target.value)
                            handleChange({ xAxis: e.target.value })
                        }}
                        className="customizer-select"
                    >
                        <option value="">Auto-detect</option>
                        {availableColumns.map(col => (
                            <option key={col} value={col}>{col}</option>
                        ))}
                    </select>
                    <small style={{ color: '#888', fontSize: '12px' }}>Select column for labels/categories</small>
                </div>
            )}

            {/* Y-Axis Column Selection */}
            {availableColumns.length > 0 && (
                <div className="customizer-field">
                    <label>Y-Axis Column</label>
                    <select
                        value={yAxis}
                        onChange={(e) => {
                            setYAxis(e.target.value)
                            handleChange({ yAxis: e.target.value })
                        }}
                        className="customizer-select"
                    >
                        <option value="">Auto-detect</option>
                        {availableColumns.map(col => (
                            <option key={col} value={col}>{col}</option>
                        ))}
                    </select>
                    <small style={{ color: '#888', fontSize: '12px' }}>Select column for values</small>
                </div>
            )}

            <div className="customizer-field">
                <label>Color Theme</label>
                <select
                    value={colorTheme}
                    onChange={(e) => {
                        setColorTheme(e.target.value)
                        handleChange({ colorTheme: e.target.value })
                    }}
                    className="customizer-select"
                >
                    {Object.entries(COLOR_THEMES).map(([key, theme]) => (
                        <option key={key} value={key}>{theme.name}</option>
                    ))}
                </select>
                <div className="color-preview">
                    {COLOR_THEMES[colorTheme].colors.map((color, i) => (
                        <div key={i} className="color-swatch" style={{ backgroundColor: color }} />
                    ))}
                </div>
            </div>

            <div className="customizer-field">
                <label className="checkbox-label">
                    <input
                        type="checkbox"
                        checked={showLegend}
                        onChange={(e) => {
                            setShowLegend(e.target.checked)
                            handleChange({ showLegend: e.target.checked })
                        }}
                    />
                    <span>Show Legend</span>
                </label>
            </div>

            <div className="customizer-field">
                <label className="checkbox-label">
                    <input
                        type="checkbox"
                        checked={showDataLabels}
                        onChange={(e) => {
                            setShowDataLabels(e.target.checked)
                            handleChange({ showDataLabels: e.target.checked })
                        }}
                    />
                    <span>Show Data Labels</span>
                </label>
            </div>
        </div>
    )
}

export { ChartCustomizer, COLOR_THEMES }
