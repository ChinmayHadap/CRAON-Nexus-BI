import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { FolderTree } from '../components/FolderTree'
import { FolderCreateModal } from '../components/FolderCreateModal'
import { ParameterForm } from '../components/ParameterForm'
import { useAuth } from '../context/AuthContext'
import { Line, Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend } from 'chart.js'
import { ChartCustomizer } from '../components/ChartCustomizer'
import ChartView from '../components/ChartView'
import ReportCard from '../components/ReportCard'
import { getSelectedSourceId } from '../lib/source'
import FavoriteButton from '../components/FavoriteButton'
import { favoritesApi } from '../api/favorites'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend)

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

const safeJsonParseDeep = (val, fallback = {}) => {
  if (!val) return fallback
  if (typeof val === 'object') return val
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      if (typeof parsed === 'string') return safeJsonParseDeep(parsed, fallback)
      return parsed
    } catch { return fallback }
  }
  return fallback
}

function todayISO(d = new Date()) { return d.toISOString().slice(0, 10) }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const defaultFrom = todayISO(addDays(new Date(), -30))
const defaultTo = todayISO(new Date())

export default function Reports() {
  const navigate = useNavigate()

  // Folder state
  const [folders, setFolders] = useState([])
  const [selectedFolderId, setSelectedFolderId] = useState(null)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [parentFolderIdForCreate, setParentFolderIdForCreate] = useState(null)

  const { token } = useAuth()

  // Search state
  const [searchQuery, setSearchQuery] = useState('')

  // Execution state (for running saved reports)
  const [datasets, setDatasets] = useState([])
  const [rows, setRows] = useState([])
  const [chart, setChart] = useState('table')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [visualConfig, setVisualConfig] = useState({})
  const [error, setError] = useState(null)
  const [dynamicParams, setDynamicParams] = useState({})

  const [savedReports, setSavedReports] = useState([])
  const [dashboards, setDashboards] = useState([])
  const [pinModalOpen, setPinModalOpen] = useState(false)
  const [reportToPin, setReportToPin] = useState(null)

  // Parameter Modal State
  const [showParamsModal, setShowParamsModal] = useState(false);
  const [currentReport, setCurrentReport] = useState(null);
  const [parameterValues, setParameterValues] = useState({});

  // Results Display State
  const [reportResults, setReportResults] = useState(null)
  const [showResultsModal, setShowResultsModal] = useState(false)
  const [runningReportId, setRunningReportId] = useState(null)

  useEffect(() => {
    if (token) {
      fetchFolders()
      fetchDatasets() // Still needed for running saved reports
      fetchSavedReports()
      fetchDashboards()
    }
  }, [token])

  useEffect(() => {
    fetchSavedReports()
  }, [selectedFolderId])

  const fetchFolders = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/folders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await response.json()
      // Backend uses sendSuccess which wraps response in { success: true, data: {...} }
      const folders = data.data?.folders || data.folders || []
      setFolders(folders)
    } catch (error) {
      console.error('Error fetching folders:', error)
    }
  }

  const fetchDatasets = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/datasets`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await response.json()
      const datasetList = data.data || data || []
      const datasetsArray = Array.isArray(datasetList) ? datasetList : []
      setDatasets(datasetsArray)
    } catch (error) {
      console.error('Error fetching datasets:', error)
      setDatasets([])
    }
  }

  const fetchSavedReports = async () => {
    console.log('🔍 Fetching saved reports...');
    setLoading(true);

    try {
      const url = selectedFolderId
        ? `${API_BASE}/api/folders/${selectedFolderId}/reports`
        : `${API_BASE}/api/reports/saved`

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      console.log('🔍 Response status:', response.status);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json()
      // Backend uses sendSuccess which wraps response
      const reports = data.data || data || []
      console.log('🔍 Reports loaded:', reports.length, 'reports');
      setSavedReports(Array.isArray(reports) ? reports : [])
      setError(null);
    } catch (error) {
      console.error('❌ Failed to load reports:', error)
      setError(error.message)
      setSavedReports([])
    } finally {
      // CRITICAL: Always clear loading, even on error
      console.log('🔍 Setting loading to FALSE');
      setLoading(false);
    }
  }

  const fetchDashboards = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/dashboards`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await response.json()
      setDashboards(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching dashboards:', error)
      setDashboards([])
    }
  }

  const handlePinToDashboard = async (dashboardId) => {
    if (!reportToPin) return
    try {
      await fetch(`${API_BASE}/api/dashboards/${dashboardId}/widgets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          report_id: reportToPin.id,
          layout: {
            x: 0,
            y: 0,
            w: 6,
            h: 4,
            title: reportToPin.name,
            chart_type: safeJsonParseDeep(reportToPin.visualization_config, {}).type || 'table'
          }
        })
      })
      alert('Report pinned to dashboard!')
      setPinModalOpen(false)
      setReportToPin(null)
    } catch (error) {
      console.error('Error pinning to dashboard:', error)
      alert('Failed to pin report')
    }
  }

  // Filter reports based on search query
  const filteredReports = savedReports.filter(report =>
    report.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    report.description?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const runSavedReport = async (report) => {
    console.log('🔍 Checking report for parameters:', report);

    const foundId = report?.id || report?.report_id || report?.reportId;
    const reportObject = report?.report || report;

    if (!foundId) {
      console.error('❌ No report ID found!', report);
      alert('Error: Cannot run report - no ID found');
      return;
    }

    // Check if report has parameters
    let params = reportObject.params;

    // Parse params if it's a JSON string
    if (typeof params === 'string') {
      try {
        params = JSON.parse(params);
      } catch (e) {
        console.warn('Could not parse params:', e);
        params = null;
      }
    }

    console.log('🔍 Report params:', params);

    // If report has parameters, show parameter modal first
    if (params && Array.isArray(params) && params.length > 0) {
      console.log('📋 Report requires parameters, showing modal...');
      setCurrentReport({ ...reportObject, id: foundId });
      setShowParamsModal(true);

      // Initialize parameter values with defaults
      const initialValues = {};
      params.forEach(param => {
        if (param.default) {
          initialValues[param.name] = param.default;
        } else if (param.type === 'date') {
          initialValues[param.name] = new Date().toISOString().split('T')[0];
        } else {
          initialValues[param.name] = '';
        }
      });
      setParameterValues(initialValues);
      return;
    }

    // If no parameters, run directly
    console.log('▶️ No parameters required, running directly...');
    await executeReport(foundId, reportObject, {});
  }

  const executeReport = async (reportId, reportObject, params) => {
    const url = `${API_BASE}/api/reports/${reportId}/run`; // Use API_BASE constant
    console.log('🚀 Executing report:', reportId, 'with params:', params);

    try {
      setRunningReportId(reportId);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        console.log('⏱️ Request timeout after 30 seconds');
        controller.abort();
      }, 30000);

      // Include source header
      const sourceId = getSelectedSourceId();

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'x-source-id': sourceId
        },
        body: JSON.stringify({ parameters: params }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      console.log('✅ Response status:', response.status, response.statusText);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Response error:', errorText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Report response:', data);

      // Handle wrapped response (standard Craon format)
      const responseData = data.data || data;
      const rows = responseData.rows || responseData;

      console.log('✅ Setting rows:', rows?.length || 0, 'rows');

      setRows(rows || []);

      // Show results in modal
      setReportResults({
        reportName: reportObject.name || 'Report',
        reportId: reportId,
        data: responseData,
        parameters: params
      });
      setShowResultsModal(true);

      // Configure chart if present
      const vc = safeJsonParseDeep(reportObject.visualization_config, {});
      setChart(vc.type || reportObject.chart || 'table');
      setVisualConfig(vc);
      setName(reportObject.name);

      // Close parameter modal if open
      setShowParamsModal(false);

      // Track view
      try { favoritesApi.recordView(reportId); } catch (e) { }

    } catch (error) {
      console.error('❌ Error executing report:', error);

      if (error.name === 'AbortError') {
        alert('Report took too long (timeout after 30s)');
      } else {
        alert(`Failed to run report: ${error.message}`);
      }
      setRows([]); // Clear rows on error
    } finally {
      setRunningReportId(null);
    }
  }

  const handleDeleteReport = async (reportId) => {
    if (!confirm('Delete this report?')) return
    try {
      await fetch(`${API_BASE}/api/reports/saved/${reportId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      fetchSavedReports()
    } catch (error) {
      console.error('Error deleting report:', error)
      alert('Failed to delete report')
    }
  }

  const handleCreateFolder = (parentId) => {
    setParentFolderIdForCreate(parentId)
    setCreateModalOpen(true)
  }

  const handleSubmitFolder = async (folderData) => {
    try {
      await fetch(`${API_BASE}/api/folders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(folderData)
      })
      fetchFolders()
    } catch (error) { console.error('Error creating folder:', error) }
  }

  const handleRenameFolder = async (folderId) => {
    const newName = prompt('Enter new folder name:')
    if (!newName) return
    try {
      await fetch(`${API_BASE}/api/folders/${folderId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: newName })
      })
      fetchFolders()
    } catch (error) { console.error('Error renaming folder:', error) }
  }

  const handleDeleteFolder = async (folderId) => {
    if (!confirm('Delete this folder? Reports will be moved to parent folder.')) return
    try {
      await fetch(`${API_BASE}/api/folders/${folderId}?action=move_to_parent`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      fetchFolders()
      if (selectedFolderId === folderId) setSelectedFolderId(null)
    } catch (error) { console.error('Error deleting folder:', error) }
  }

  console.log('🔍 RENDER STATE:', { loading, error, reportsCount: savedReports.length, showResultsModal, hasResults: !!reportResults });

  return (
    <section className="flex h-screen overflow-hidden">
      {/* Folder Sidebar */}
      <aside className="w-64 border-r border-gray-200 p-4 overflow-y-auto bg-gray-50">
        <FolderTree
          folders={folders}
          selectedFolderId={selectedFolderId}
          onSelectFolder={setSelectedFolderId}
          onCreateFolder={handleCreateFolder}
          onRenameFolder={handleRenameFolder}
          onDeleteFolder={handleDeleteFolder}
        />
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading reports...</p>
            </div>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded m-6">
            <h3 className="font-bold text-red-900">Error Loading Reports</h3>
            <p className="text-red-700">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 px-4 py-2 bg-red-600 text-white rounded"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Reports</h1>

            {savedReports.length === 0 ? (
              <p className="text-gray-500">No reports found</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedReports.map(report => (
                  <div key={report.id} className="border rounded-lg p-4 shadow-sm">
                    <h3 className="font-semibold text-lg">{report.name}</h3>
                    {report.description && (
                      <p className="text-sm text-gray-600 mt-2">{report.description}</p>
                    )}
                    <button
                      onClick={() => runSavedReport(report)}
                      disabled={runningReportId === report.id}
                      className={`mt-4 px-4 py-2 rounded transition-colors ${runningReportId === report.id
                        ? 'bg-gray-400 cursor-not-allowed text-white'
                        : 'bg-purple-600 hover:bg-purple-700 text-white'
                        }`}
                    >
                      {runningReportId === report.id ? 'Running...' : 'Run'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Results Modal - AFTER reports list */}
            {showResultsModal && reportResults && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] flex flex-col m-4">
                  <div className="flex justify-between items-center px-6 py-4 border-b">
                    <h2 className="text-xl font-bold">
                      ✅ {reportResults.reportName} - Results
                    </h2>
                    <button
                      onClick={() => {
                        setShowResultsModal(false);
                        setReportResults(null);
                      }}
                      className="text-gray-500 hover:text-gray-700 text-2xl"
                    >
                      ×
                    </button>
                  </div>
                  <div className="flex-1 overflow-auto p-6">
                    <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded">
                      <p className="text-green-800">Report executed successfully!</p>
                      {reportResults.parameters && Object.keys(reportResults.parameters).length > 0 && (
                        <div className="mt-2 text-sm text-green-700">
                          <strong>Parameters:</strong>
                          <ul className="list-disc pl-5 mt-1">
                            {Object.entries(reportResults.parameters).map(([k, v]) => (
                              <li key={k}>{k}: {v}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                    <pre className="bg-gray-50 p-4 rounded border overflow-auto text-sm">
                      {JSON.stringify(reportResults.data, null, 2)}
                    </pre>
                  </div>
                  <div className="px-6 py-4 border-t flex justify-end">
                    <button
                      onClick={() => {
                        setShowResultsModal(false);
                        setReportResults(null);
                      }}
                      className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Parameter Input Modal */}
            {showParamsModal && currentReport && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
                  <div className="flex justify-between items-center px-6 py-4 border-b">
                    <div>
                      <h2 className="text-xl font-bold">{currentReport.name}</h2>
                      <p className="text-sm text-gray-600 mt-1">Enter report parameters</p>
                    </div>
                    <button
                      onClick={() => {
                        setShowParamsModal(false);
                        setCurrentReport(null);
                        setParameterValues({});
                      }}
                      className="text-gray-400 hover:text-gray-600 text-2xl"
                    >
                      ×
                    </button>
                  </div>

                  <div className="flex-1 overflow-auto px-6 py-4">
                    {(() => {
                      let params = currentReport.params;
                      if (typeof params === 'string') {
                        try {
                          params = JSON.parse(params);
                        } catch (e) {
                          params = [];
                        }
                      }

                      if (!Array.isArray(params)) params = [];

                      return (
                        <div className="space-y-4">
                          {params.map((param, index) => (
                            <div key={index} className="flex flex-col">
                              <label className="font-semibold mb-2">
                                {param.label || param.name}
                                {param.required && <span className="text-red-500 ml-1">*</span>}
                              </label>

                              {param.type === 'date' ? (
                                <input
                                  type="date"
                                  value={parameterValues[param.name] || ''}
                                  onChange={(e) => setParameterValues({
                                    ...parameterValues,
                                    [param.name]: e.target.value
                                  })}
                                  className="border border-gray-300 rounded px-3 py-2"
                                  required={param.required}
                                />
                              ) : param.type === 'number' ? (
                                <input
                                  type="number"
                                  value={parameterValues[param.name] || ''}
                                  onChange={(e) => setParameterValues({
                                    ...parameterValues,
                                    [param.name]: e.target.value
                                  })}
                                  className="border border-gray-300 rounded px-3 py-2"
                                  placeholder={param.placeholder}
                                  required={param.required}
                                />
                              ) : param.type === 'select' && param.options ? (
                                <select
                                  value={parameterValues[param.name] || ''}
                                  onChange={(e) => setParameterValues({
                                    ...parameterValues,
                                    [param.name]: e.target.value
                                  })}
                                  className="border border-gray-300 rounded px-3 py-2"
                                  required={param.required}
                                >
                                  <option value="">Select...</option>
                                  {param.options.map((opt, i) => (
                                    <option key={i} value={opt.value || opt}>
                                      {opt.label || opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={parameterValues[param.name] || ''}
                                  onChange={(e) => setParameterValues({
                                    ...parameterValues,
                                    [param.name]: e.target.value
                                  })}
                                  className="border border-gray-300 rounded px-3 py-2"
                                  placeholder={param.placeholder}
                                  required={param.required}
                                />
                              )}

                              {param.description && (
                                <p className="text-sm text-gray-500 mt-1">{param.description}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="px-6 py-4 border-t flex justify-end gap-3">
                    <button
                      onClick={() => {
                        setShowParamsModal(false);
                        setCurrentReport(null);
                        setParameterValues({});
                      }}
                      className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => executeReport(currentReport.id, currentReport, parameterValues)}
                      disabled={runningReportId === currentReport.id}
                      className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:bg-gray-400"
                    >
                      {runningReportId === currentReport.id ? 'Running...' : 'Run Report'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>



      {/* Folder Create Modal */}
      <FolderCreateModal
        open={createModalOpen}
        parentFolderId={parentFolderIdForCreate}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleSubmitFolder}
      />



      {/* Pin to Dashboard Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-96 max-w-full">
            <h3 className="text-lg font-semibold mb-4">📌 Pin to Dashboard</h3>
            {/* Dashboard List */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {dashboards.map(dash => (
                <button
                  key={dash.id}
                  onClick={() => handlePinToDashboard(dash.id)}
                  className="w-full text-left px-4 py-2 border border-gray-200 rounded-md hover:bg-purple-50 hover:border-purple-300 transition"
                >
                  📊 {dash.name}
                </button>
              ))}
            </div>
            <button onClick={() => setPinModalOpen(false)} className="mt-4 text-gray-500 w-full text-center">Cancel</button>
          </div>
        </div>
      )}

    </section>
  )
}
