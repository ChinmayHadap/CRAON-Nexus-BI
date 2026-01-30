import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { SQLEditor } from '../components/SQLEditor'
import { ParameterDetector } from '../components/ParameterDetector'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'
const SAMPLE_SQL = `SELECT 
  status as Status,
  COUNT(*) as ExecutionCount
FROM dbo.report_executions
WHERE executed_at >= @FromDate 
  AND executed_at <= @ToDate
GROUP BY status
ORDER BY ExecutionCount DESC`


export default function CreateDatasetSQL() {
    const { token } = useAuth()
    const navigate = useNavigate()
    const [sqlText, setSqlText] = useState(SAMPLE_SQL)
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const [parameters, setParameters] = useState([])
    const [validationResult, setValidationResult] = useState(null)
    const [previewData, setPreviewData] = useState(null)
    const [loading, setLoading] = useState(false)
    const [previewLoading, setPreviewLoading] = useState(false)
    const [error, setError] = useState(null)
    const [availableDbs, setAvailableDbs] = useState([])

    useState(() => {
        // Fetch databases list
        const fetchDbs = async () => {
            try {
                const headers = { Authorization: `Bearer ${token}` }
                const res = await fetch(`${API_BASE}/api/meta/databases`, { headers })
                if (res.ok) {
                    const data = await res.json()
                    setAvailableDbs(data.data || [])
                }
            } catch (e) {
                console.error('Failed to fetch databases', e)
            }
        }
        if (token) fetchDbs()
    }, [token])

    const handleDetectParameters = async () => {
        setLoading(true)
        setError(null)
        setValidationResult(null)

        try {
            // F-011: Use Authorization header from stored token instead of hardcoded roles
            const headers = { 'Content-Type': 'application/json' }
            if (token) headers['Authorization'] = `Bearer ${token}`

            const response = await fetch(`${API_BASE}/api/datasets/sql/validate`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ sqlText })
            })

            const data = await response.json()

            if (response.ok && data.valid) {
                const payload = data.data || data
                setParameters(payload.parameters || [])
                setValidationResult({ valid: true, message: payload.message })
            } else {
                const errMsg = data.error?.message || data.error || 'Validation failed'
                setError(errMsg)
                setValidationResult({ valid: false, error: errMsg })
            }
        } catch (err) {
            setError('Failed to validate SQL: ' + err.message)
        } finally {
            setLoading(false)
        }
    }

    const handlePreview = async () => {
        if (!sqlText.trim()) return

        setPreviewLoading(true)
        setError(null)
        setPreviewData(null)

        try {
            // F-011: Use Authorization header from stored token
            const headers = { 'Content-Type': 'application/json' }
            if (token) headers['Authorization'] = `Bearer ${token}`

            const response = await fetch(`${API_BASE}/api/datasets/sql/preview-adhoc`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ sqlText, parameters })
            })

            const data = await response.json()

            if (response.ok) {
                const payload = data.data || data
                setPreviewData(payload)
                if (payload.message) alert(payload.message)
            } else {
                setError(data.error?.message || data.error || 'Preview failed')
            }
        } catch (err) {
            setError('Failed to preview: ' + err.message)
        } finally {
            setPreviewLoading(false)
        }
    }

    const handleSave = async (intent = 'save') => {
        if (!name.trim()) {
            alert('Please enter a dataset name')
            return
        }

        if (!sqlText.trim()) {
            alert('Please enter SQL query')
            return
        }

        setLoading(true)
        setError(null)

        try {
            // F-011: Use Authorization header from stored token
            const headers = { 'Content-Type': 'application/json' }
            if (token) headers['Authorization'] = `Bearer ${token}`

            const response = await fetch(`${API_BASE}/api/datasets/sql`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    name,
                    description,
                    sqlText,
                    parameters
                })
            })

            const data = await response.json()

            if (response.ok) {
                const payload = data.data || data
                if (intent === 'build') {
                    alert('✅ Dataset created! Redirecting to report builder...')
                    // Redirect to wizard with ID
                    const newId = payload.dataset?.id
                    if (newId) {
                        navigate(`/reports/create?datasetId=${newId}`)
                    } else {
                        // Fallback if ID missing (shouldn't happen)
                        navigate('/reports/create')
                    }
                } else {
                    alert('✅ SQL Dataset created successfully!')
                    // Reset form
                    setName('')
                    setDescription('')
                    setSqlText(SAMPLE_SQL)
                    setParameters([])
                    setValidationResult(null)
                    setPreviewData(null) // Clear preview data on successful save
                }
            } else {
                const errMsg = data.error?.message || data.error || 'Failed to create dataset'
                setError(errMsg)
                alert('Error: ' + errMsg)
            }
        } catch (err) {
            setError('Failed to save dataset: ' + err.message)
            alert('Error: ' + err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="container mx-auto p-6 max-w-6xl">
            <div className="mb-6">
                <h1 className="text-2xl font-bold mb-2">📝 Create SQL Dataset</h1>
                <p className="text-gray-600">
                    Create a reusable dataset by pasting custom SQL queries with parameters.
                </p>
            </div>

            {/* SQL Editor */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <div className="flex justify-between items-center mb-3">
                    <label className="block text-sm font-medium text-gray-700">
                        SQL Query <span className="text-red-500">*</span>
                    </label>
                    <button
                        onClick={handleDetectParameters}
                        disabled={loading || !sqlText.trim()}
                        className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {loading ? '⏳ Validating...' : '🔍 Detect Parameters'}
                    </button>
                </div>

                <SQLEditor
                    value={sqlText}
                    onChange={setSqlText}
                    height="400px"
                />

                <div className="mt-3 text-xs text-gray-500 space-y-1">
                    <p>💡 Use <code className="bg-gray-200 px-1 rounded">@ParameterName</code> syntax for parameters (e.g., @FromDate, @Branch)</p>
                    <p>✓ Only SELECT statements allowed | ✓ Must use 3-part naming for other databases: <code>[DBName].[Schema].[Table]</code></p>

                    <div className="mt-2 text-gray-400">
                        <strong>Available Databases: </strong>
                        <span className="italic">{availableDbs.length > 0 ? availableDbs.join(', ') : 'Loading...'}</span>
                    </div>
                </div>

                {/* Validation Result */}
                {validationResult && (
                    <div className={`mt-3 p-3 rounded ${validationResult.valid
                        ? 'bg-green-50 border border-green-200 text-green-700'
                        : 'bg-red-50 border border-red-200 text-red-700'
                        }`}>
                        {validationResult.valid ? (
                            <p>✅ {validationResult.message}</p>
                        ) : (
                            <p>❌ {validationResult.error}</p>
                        )}
                    </div>
                )}

                {error && (
                    <div className="mt-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded">
                        ❌ {error}
                    </div>
                )}
            </div>

            {/* Parameter Table */}
            {parameters.length > 0 && (
                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <ParameterDetector
                        parameters={parameters}
                        onParametersChange={setParameters}
                    />
                </div>
            )}

            {/* Preview Results */}
            {previewData && (
                <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <h3 className="font-semibold mb-3">Preview Results</h3>
                    <div className="bg-gray-50 p-4 rounded border border-gray-200">
                        <div className="mb-2 text-sm text-gray-600 font-mono break-all bg-gray-100 p-2 rounded">
                            {previewData.executableSQL}
                        </div>

                        {previewData.rows && previewData.rows.length > 0 ? (
                            <div className="overflow-x-auto mt-4">
                                <table className="min-w-full divide-y divide-gray-200 text-sm">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            {previewData.columns.map(col => (
                                                <th key={col} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                    {col}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {previewData.rows.map((row, i) => (
                                            <tr key={i}>
                                                {previewData.columns.map(col => (
                                                    <td key={col} className="px-3 py-2 whitespace-nowrap text-gray-900">
                                                        {row[col] !== null ? String(row[col]) : <span className="text-gray-400">NULL</span>}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="text-sm text-gray-500 italic mt-2">
                                (No rows returned)
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Dataset Metadata */}
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <h2 className="text-lg font-semibold mb-4">Dataset Information</h2>

                <div className="grid grid-cols-1 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Dataset Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g., Custom Sales Analysis"
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description (optional)
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Brief description of this dataset and its purpose..."
                            rows="3"
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                    </div>
                </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 justify-end">
                <button
                    onClick={() => {
                        if (confirm('Clear all data and start over?')) {
                            setName('')
                            setDescription('')
                            setSqlText(SAMPLE_SQL)
                            setParameters([])
                            setValidationResult(null)
                            setPreviewData(null) // Clear preview data on clear
                            setError(null)
                        }
                    }}
                    className="px-6 py-2 border border-gray-300 rounded hover:bg-gray-50"
                >
                    Clear
                </button>

                <button
                    onClick={handlePreview}
                    disabled={previewLoading || !sqlText.trim()}
                    className="bg-gray-600 text-white px-6 py-2 rounded hover:bg-gray-700 disabled:bg-gray-300"
                >
                    {previewLoading ? '⏳ Running...' : '👁️ Preview Data'}
                </button>

                <button
                    onClick={() => handleSave('save')}
                    disabled={loading || !name.trim() || !sqlText.trim()}
                    className="bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                >
                    {loading ? '⏳ Saving...' : '💾 Save Dataset'}
                </button>

                <button
                    onClick={() => handleSave('build')}
                    disabled={loading || !name.trim() || !sqlText.trim()}
                    className="bg-purple-600 text-white px-6 py-2 rounded hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                >
                    {loading ? '⏳...' : '🚀 Save & Build Report'}
                </button>
            </div>
        </div>
    )
}
