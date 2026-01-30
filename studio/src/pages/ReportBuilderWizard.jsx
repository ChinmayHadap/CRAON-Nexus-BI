import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { ChartCustomizer } from '../components/ChartCustomizer'
import { useAuth } from '../context/AuthContext'
import './ReportBuilderWizard.css'

const ReportBuilderWizard = () => {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const preSelectedDatasetId = searchParams.get('datasetId')

    const { token } = useAuth()
    const [step, setStep] = useState(1)
    const [selectedDataset, setSelectedDataset] = useState(null)
    const [parameters, setParameters] = useState({})
    const [visualConfig, setVisualConfig] = useState({
        type: 'table',
        xAxis: '',
        yAxis: '',
        formatting: {} // { "ColumnName": "currency" }
    })
    const [reportName, setReportName] = useState('')
    const [reportDescription, setReportDescription] = useState('')
    const [folderId, setFolderId] = useState('')

    const nextStep = () => setStep(prev => Math.min(prev + 1, 3))
    const prevStep = () => setStep(prev => Math.max(prev - 1, 1))

    const handleSaveReport = async () => {
        const reportData = {
            name: reportName,
            description: reportDescription,
            dataset_id: selectedDataset?.id,
            dataset_type: selectedDataset?.type,
            proc: selectedDataset?.name, // Send dataset name for all types
            dataset_slug: selectedDataset?.name, // Also include dataset_slug for compatibility
            params: parameters,
            chart: visualConfig.type,
            visualization_config: visualConfig,
            folder_id: folderId || null
        }

        try {
            // F-011: Use Authorization header from stored token instead of hardcoded roles
            const headers = { 'Content-Type': 'application/json' }
            if (token) headers['Authorization'] = `Bearer ${token}`

            const response = await fetch('http://localhost:4000/api/reports/saved', {
                method: 'POST',
                headers,
                body: JSON.stringify(reportData)
            })

            if (response.ok) {
                alert('Report saved successfully!')
                navigate('/reports')
            } else {
                const error = await response.json()
                alert('Failed to save report: ' + (error.error || 'Unknown error'))
            }
        } catch (error) {
            console.error('Save error:', error)
            alert('Error saving report: ' + error.message)
        }
    }

    return (
        <div className="wizard-container">
            {/* Header ... */}

            <div className="wizard-body">
                {step === 1 && (
                    <Step1DatasetSelection
                        selectedDataset={selectedDataset}
                        setSelectedDataset={setSelectedDataset}
                        preSelectedDatasetId={preSelectedDatasetId}
                    />
                )}

                {step === 2 && (
                    <Step2Configuration
                        dataset={selectedDataset}
                        parameters={parameters}
                        setParameters={setParameters}
                    />
                )}

                {step === 3 && (
                    <Step3Visualization
                        dataset={selectedDataset}
                        parameters={parameters}
                        visualConfig={visualConfig}
                        setVisualConfig={setVisualConfig}
                        reportName={reportName}
                        setReportName={setReportName}
                        reportDescription={reportDescription}
                        setReportDescription={setReportDescription}
                        folderId={folderId}
                        setFolderId={setFolderId}
                    />
                )}
            </div>

            <div className="wizard-footer">
                {step > 1 && (
                    <button onClick={prevStep} className="btn-secondary">← Previous</button>
                )}
                {step < 3 && (
                    <button
                        onClick={nextStep}
                        className="btn-primary"
                        disabled={step === 1 && !selectedDataset}
                    >
                        Next →
                    </button>
                )}
                {step === 3 && (
                    <button
                        onClick={handleSaveReport}
                        className="btn-success"
                        disabled={!reportName.trim()}
                    >
                        💾 Save Report
                    </button>
                )}
            </div>
        </div>
    )
}

const Step1DatasetSelection = ({ selectedDataset, setSelectedDataset, preSelectedDatasetId }) => {
    const { token } = useAuth()
    const [datasets, setDatasets] = useState([])
    const [sqlDatasets, setSqlDatasets] = useState([])
    const [filter, setFilter] = useState('')

    React.useEffect(() => {
        // F-011: Use Authorization header from stored token
        const headers = {}
        if (token) headers['Authorization'] = `Bearer ${token}`

        Promise.all([
            fetch('http://localhost:4000/api/datasets', { headers }).then(r => r.json())
        ]).then(([data]) => {
            const payload = data.data || data
            const list = Array.isArray(payload) ? payload : []
            setDatasets(list)

            // Auto-select if requested
            if (preSelectedDatasetId) {
                // Note: spList and sqlList were referenced in original code but not defined in this scope. 
                // Assuming "list" contains all.
                const found = list.find(d =>
                    String(d.id) === String(preSelectedDatasetId) ||
                    d.name === preSelectedDatasetId
                )
                if (found) {
                    setSelectedDataset(found)
                }
            }
        }).catch(err => console.error('Failed to fetch datasets:', err))
    }, [token, preSelectedDatasetId, setSelectedDataset]) // Added dependencies

    const allDatasets = datasets
    const filtered = allDatasets.filter(d =>
        d.name?.toLowerCase().includes(filter.toLowerCase()) ||
        d.title?.toLowerCase().includes(filter.toLowerCase())
    )

    return (
        <div className="step-content">
            <div className="flex justify-between items-center mb-4">
                <h2>Select a Dataset</h2>
                <Link to="/datasets/sql/create" className="btn-secondary text-sm">
                    + Create New SQL Dataset
                </Link>
            </div>

            <input
                type="text"
                placeholder="🔍 Search datasets..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="search-input"
            />

            <div className="dataset-grid">
                {filtered.map(dataset => (
                    <div
                        key={dataset.id || dataset.name}
                        className={`dataset-card ${selectedDataset?.name === dataset.name ? 'selected' : ''}`}
                        onClick={() => setSelectedDataset(dataset)}
                    >
                        <div className="dataset-type-badge">{dataset.type === 'sp' ? 'Stored Proc' : 'Ad-hoc SQL'}</div>
                        <h3>{dataset.title || dataset.name}</h3>
                        <p>{dataset.description || 'No description'}</p>
                        {dataset.params && (
                            <div className="param-count">{dataset.params.length} parameters</div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}

const Step2Configuration = ({ dataset, parameters, setParameters }) => {
    const params = dataset?.params || dataset?.parameters || []

    const handleParamChange = (paramName, value) => {
        setParameters(prev => ({ ...prev, [paramName]: value }))
    }

    return (
        <div className="step-content">
            <h2>Configure Parameters</h2>
            <p>Selected: <strong>{dataset?.title || dataset?.name}</strong></p>

            {params.length === 0 ? (
                <p className="info-message">This dataset has no parameters.</p>
            ) : (
                <div className="param-form">
                    {params.map(param => {
                        const paramName = typeof param === 'string' ? param : param.name
                        const paramType = param.type || 'string'

                        return (
                            <div key={paramName} className="param-field">
                                <label>{paramName}</label>
                                <input
                                    type={paramType === 'date' ? 'date' : paramType === 'number' ? 'number' : 'text'}
                                    value={parameters[paramName] || ''}
                                    onChange={(e) => handleParamChange(paramName, e.target.value)}
                                    placeholder={`Enter ${paramName}`}
                                />
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

const Step3Visualization = ({
    dataset,
    parameters,
    visualConfig,
    setVisualConfig,
    reportName,
    setReportName,
    reportDescription,
    setReportDescription,
    folderId,
    setFolderId
}) => {
    const { token } = useAuth()
    const [folders, setFolders] = useState([])

    React.useEffect(() => {
        const headers = {}
        if (token) headers['Authorization'] = `Bearer ${token}`

        fetch('http://localhost:4000/api/folders', { headers })
            .then(r => r.json())
            .then(data => {
                const payload = data.data || data
                setFolders(payload.folders || [])
            })
            .catch(err => console.error('Failed to fetch folders:', err))
    }, [token])

    /* Flatten folder tree for dropdown */
    const flattenFolders = (nodes, depth = 0) => {
        let options = []
        nodes.forEach(node => {
            options.push({ id: node.id, name: node.name, depth })
            if (node.children && node.children.length > 0) {
                options = [...options, ...flattenFolders(node.children, depth + 1)]
            }
        })
        return options
    }
    const flatOptions = flattenFolders(folders)

    return (
        <div className="step-content">
            <h2>Visualization & Save</h2>

            <div className="form-section">
                <label>Report Name *</label>
                <input
                    type="text"
                    value={reportName}
                    onChange={(e) => setReportName(e.target.value)}
                    placeholder="e.g., Q1 Sales Analysis"
                    className="full-width"
                />
            </div>

            <div className="form-section">
                <label>Description</label>
                <textarea
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder="Optional description..."
                    rows="3"
                    className="full-width"
                />
            </div>

            <div className="form-section">
                <label>Folder (Optional)</label>
                <select
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    className="full-width"
                >
                    <option value="">(Root Folder)</option>
                    {flatOptions.map(f => (
                        <option key={f.id} value={f.id}>
                            {'\u00A0\u00A0'.repeat(f.depth)}📁 {f.name}
                        </option>
                    ))}
                </select>
            </div>

            <div className="form-section">
                <label>Chart Type</label>
                <select
                    value={visualConfig.type}
                    onChange={(e) => setVisualConfig(prev => ({ ...prev, type: e.target.value }))}
                >
                    <option value="table">Table</option>
                    <option value="line">Line Chart</option>
                    <option value="bar">Bar Chart</option>
                    <option value="horizontal-bar">Horizontal Bar</option>
                    <option value="stacked-bar">Stacked Bar</option>
                    <option value="pie">Pie Chart</option>
                    <option value="donut">Donut Chart</option>
                    <option value="area">Area Chart</option>
                    <option value="radar">Radar Chart</option>
                    <option value="scatter">Scatter Plot</option>
                    <option value="funnel">Funnel Chart</option>
                    <option value="gauge">Gauge Chart</option>
                    <option value="kpi">KPI Card</option>
                    <option value="pivot">Pivot Table</option>
                </select>
            </div>

            {visualConfig.type !== 'table' && (
                <>
                    <div className="form-section">
                        <label>X-Axis Column</label>
                        <select
                            value={visualConfig.xAxis}
                            onChange={(e) => setVisualConfig(prev => ({ ...prev, xAxis: e.target.value }))}
                            className="full-width"
                        >
                            <option value="">Auto-detect</option>
                            <option value="InvoiceDate">Invoice Date</option>
                            <option value="Day">Day</option>
                            <option value="Month">Month</option>
                            <option value="Branch">Branch</option>
                            <option value="BranchCode">Branch Code</option>
                            <option value="CustomerName">Customer Name</option>
                            <option value="Category">Category</option>
                            <option value="GSTIN">GSTIN</option>
                        </select>
                        <small>Select column for labels/categories (or leave Auto-detect)</small>
                    </div>

                    <div className="form-section">
                        <label>Y-Axis Column</label>
                        <select
                            value={visualConfig.yAxis}
                            onChange={(e) => setVisualConfig(prev => ({ ...prev, yAxis: e.target.value }))}
                            className="full-width"
                        >
                            <option value="">Auto-detect</option>
                            <option value="Amount">Amount</option>
                            <option value="TotalAmount">Total Amount</option>
                            <option value="TaxableAmount">Taxable Amount</option>
                            <option value="CGSTAmount">CGST Amount</option>
                            <option value="SGSTAmount">SGST Amount</option>
                            <option value="IGSTAmount">IGST Amount</option>
                            <option value="Count">Count</option>
                            <option value="Quantity">Quantity</option>
                        </select>
                        <small>Select column for values (or leave Auto-detect)</small>
                    </div>
                </>
            )}

            {visualConfig.type !== 'table' && visualConfig.type !== 'kpi' && (
                <ChartCustomizer
                    config={visualConfig.customization || {}}
                    onChange={(customization) => setVisualConfig(prev => ({ ...prev, customization }))}
                />
            )}
        </div>
    )
}

export default ReportBuilderWizard
