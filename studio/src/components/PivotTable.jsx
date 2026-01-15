import React, { useMemo, useState, useEffect } from 'react'
import { formatNumber, formatCurrency } from '../utils/formatters'

const PivotTable = ({ data = [], config = {} }) => {
    // Allow user to select pivot fields dynamically
    const [rowGroup, setRowGroup] = useState(config.rowGroup || '')
    const [colGroup, setColGroup] = useState(config.colGroup || '')
    const [valueField, setValueField] = useState(config.valueField || '')
    const [agg, setAgg] = useState(config.agg || 'sum')

    // Get available columns from data
    const availableColumns = useMemo(() => {
        if (!data || data.length === 0) return []
        return Object.keys(data[0])
    }, [data])

    // Auto-select defaults if not already set
    useEffect(() => {
        if (availableColumns.length > 0) {
            if (!rowGroup) {
                // First string column
                const firstStringCol = availableColumns.find(col =>
                    data[0] && typeof data[0][col] === 'string'
                )
                if (firstStringCol) setRowGroup(firstStringCol)
            }
            if (!valueField) {
                // First numeric column
                const firstNumCol = availableColumns.find(col =>
                    data[0] && typeof data[0][col] === 'number'
                )
                if (firstNumCol) setValueField(firstNumCol)
            }
        }
    }, [availableColumns, data, rowGroup, valueField])

    // ✅ HOOKS MUST BE CALLED BEFORE ANY EARLY RETURNS
    const pivotData = useMemo(() => {
        // Return safe empty structure when not ready
        if (!data.length || !rowGroup || !valueField) {
            return {
                rows: {},
                sortedCols: [],
                sortedRows: [],
                rowTotals: {},
                colTotals: {},
                grandTotal: 0
            }
        }

        const rowsMap = {}
        const cols = new Set()

        data.forEach(item => {
            const rKey = item?.[rowGroup] ?? 'Unknown'
            const cKey = colGroup ? (item?.[colGroup] ?? 'Total') : 'Total'
            const val = Number(item?.[valueField]) || 0

            if (!rowsMap[rKey]) rowsMap[rKey] = {}
            if (colGroup) cols.add(cKey)
            if (!rowsMap[rKey][cKey]) rowsMap[rKey][cKey] = 0

            if (agg === 'sum') rowsMap[rKey][cKey] += val
            else if (agg === 'count') rowsMap[rKey][cKey] += 1
            else if (agg === 'avg') {
                if (!rowsMap[rKey][cKey + '_count']) rowsMap[rKey][cKey + '_count'] = 0
                rowsMap[rKey][cKey] += val
                rowsMap[rKey][cKey + '_count'] += 1
            }
        })

        const sortedCols = Array.from(cols).sort()
        const sortedRows = Object.keys(rowsMap).sort()

        // Calculate Grand Totals
        const rowTotals = {}
        const colTotals = {}
        let grandTotal = 0

        sortedRows.forEach(r => {
            rowTotals[r] = 0

            if (colGroup) {
                sortedCols.forEach(c => {
                    let v = rowsMap[r][c] || 0
                    if (agg === 'avg' && rowsMap[r][c + '_count']) v = v / rowsMap[r][c + '_count']
                    rowTotals[r] += v
                    colTotals[c] = (colTotals[c] || 0) + v
                    grandTotal += v
                })
            } else {
                let v = rowsMap[r]['Total'] || 0
                if (agg === 'avg' && rowsMap[r]['Total_count']) v = v / rowsMap[r]['Total_count']
                rowTotals[r] = v
                grandTotal += v
            }
        })

        return { rows: rowsMap, sortedCols, sortedRows, rowTotals, colTotals, grandTotal }
    }, [data, rowGroup, colGroup, valueField, agg])

    // ✅ NOW early returns are safe (all hooks have been called)
    if (!data.length) return <div className="text-gray-400 p-4">No data available</div>
    if (!rowGroup || !valueField) return <div className="text-gray-400 p-4">Select pivot fields above</div>

    const { rows, sortedCols, sortedRows, rowTotals, colTotals, grandTotal } = pivotData

    return (
        <div className="space-y-4">
            {/* Column Selection Controls */}
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Pivot Configuration</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Row Field</label>
                        <select
                            value={rowGroup}
                            onChange={(e) => setRowGroup(e.target.value)}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                        >
                            <option value="">Select...</option>
                            {availableColumns.map(col => (
                                <option key={col} value={col}>{col}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Column Field (Optional)</label>
                        <select
                            value={colGroup}
                            onChange={(e) => setColGroup(e.target.value)}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                        >
                            <option value="">None</option>
                            {availableColumns.map(col => (
                                <option key={col} value={col}>{col}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Value Field</label>
                        <select
                            value={valueField}
                            onChange={(e) => setValueField(e.target.value)}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                        >
                            <option value="">Select...</option>
                            {availableColumns.map(col => (
                                <option key={col} value={col}>{col}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Aggregation</label>
                        <select
                            value={agg}
                            onChange={(e) => setAgg(e.target.value)}
                            className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                        >
                            <option value="sum">Sum</option>
                            <option value="count">Count</option>
                            <option value="avg">Average</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Pivot Table */}
            <div className="overflow-x-auto">
                <table className="min-w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-gray-100 border-b border-gray-300">
                            <th className="p-2 text-left font-semibold text-gray-700 bg-gray-200">{rowGroup} / {colGroup || 'Value'}</th>
                            {colGroup && sortedCols.map(c => (
                                <th key={c} className="p-2 text-right font-semibold text-gray-700">{c}</th>
                            ))}
                            <th className="p-2 text-right font-bold text-gray-900 bg-gray-200">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {sortedRows.map(r => (
                            <tr key={r} className="border-b border-gray-200 hover:bg-gray-50">
                                <td className="p-2 font-medium text-gray-800 bg-gray-50">{r}</td>
                                {colGroup && sortedCols.map(c => (
                                    <td key={c} className="p-2 text-right text-gray-600">
                                        {formatNumber(rows[r][c] || 0)}
                                    </td>
                                ))}
                                <td className="p-2 text-right font-bold text-gray-900 bg-gray-100">
                                    {formatNumber(rowTotals[r])}
                                </td>
                            </tr>
                        ))}
                        {/* Footer / Grand Total */}
                        <tr className="bg-gray-200 font-bold border-t-2 border-gray-300">
                            <td className="p-2">Grand Total</td>
                            {colGroup && sortedCols.map(c => (
                                <td key={c} className="p-2 text-right">
                                    {formatNumber(colTotals[c] || 0)}
                                </td>
                            ))}
                            <td className="p-2 text-right text-purple-800">
                                {formatNumber(grandTotal)}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default PivotTable
