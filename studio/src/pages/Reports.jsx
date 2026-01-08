import { useEffect, useMemo, useState } from 'react'
import { FolderTree } from '../components/FolderTree'
import { FolderCreateModal } from '../components/FolderCreateModal'
import { Line, Bar } from 'react-chartjs-2'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend)

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

function todayISO(d = new Date()) { return d.toISOString().slice(0, 10) }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const defaultFrom = todayISO(addDays(new Date(), -30))
const defaultTo = todayISO(new Date())

export default function Reports() {
  // Folder state
  const [folders, setFolders] = useState([])
  const [selectedFolderId, setSelectedFolderId] = useState(null)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [parentFolderIdForCreate, setParentFolderIdForCreate] = useState(null)

  // Report generation state
  const [datasets, setDatasets] = useState([])
  const [proc, setProc] = useState('sp_sales_register')
  const [fromDate, setFrom] = useState(defaultFrom)
  const [toDate, setTo] = useState(defaultTo)
  const [gstin, setGSTIN] = useState('')
  const [branch, setBranch] = useState('PUNE')
  const [rows, setRows] = useState([])
  const [chart, setChart] = useState('table')
  const [name, setName] = useState('My Report')
  const [loading, setLoading] = useState(false)

  // Saved reports
  const [savedReports, setSavedReports] = useState([])

  useEffect(() => {
    fetchFolders()
    fetchDatasets()
    fetchSavedReports()
  }, [])

  useEffect(() => {
    fetchSavedReports()
  }, [selectedFolderId])

  const fetchFolders = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/folders`)
      const data = await response.json()
      setFolders(data.folders || [])
    } catch (error) {
      console.error('Error fetching folders:', error)
    }
  }

  const fetchDatasets = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/datasets`)
      const data = await response.json()
      setDatasets(data)
    } catch (error) {
      console.error('Error fetching datasets:', error)
    }
  }

  const fetchSavedReports = async () => {
    try {
      const url = selectedFolderId
        ? `${API_BASE}/api/folders/${selectedFolderId}/reports`
        : `${API_BASE}/api/reports/saved`
      const response = await fetch(url)
      const data = await response.json()
      setSavedReports(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error fetching saved reports:', error)
      setSavedReports([])
    }
  }

  const payload = useMemo(() => {
    const p = { FromDate: fromDate, ToDate: toDate }
    if (gstin) p.GSTIN = gstin
    if (branch) p.BranchCode = branch
    return p
  }, [fromDate, toDate, gstin, branch])

  const run = async () => {
    setLoading(true)
    try {
      const resp = await fetch(`${API_BASE}/api/reports/${proc}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-roles': 'Finance,Branch:PUNE' },
        body: JSON.stringify(payload)
      })
      const data = await resp.json()
      setRows(data.rows || [])
    } catch (error) {
      console.error('Error running report:', error)
    } finally {
      setLoading(false)
    }
  }

  const doSave = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/reports/saved`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          proc,
          params: payload,
          chart,
          folder_id: selectedFolderId
        })
      })
      const newReport = await response.json()
      alert('Report saved!')
      fetchSavedReports()
    } catch (error) {
      console.error('Error saving report:', error)
      alert('Failed to save report')
    }
  }

  const doExport = async (fmt) => {
    const resp = await fetch(`${API_BASE}/api/reports/${proc}/export?fmt=${fmt}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-roles': 'Finance,Branch:PUNE' },
      body: JSON.stringify(payload)
    })
    const blob = await resp.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${proc}.${fmt}`
    a.click()
  }

  // Folder actions
  const handleCreateFolder = (parentId) => {
    setParentFolderIdForCreate(parentId)
    setCreateModalOpen(true)
  }

  const handleSubmitFolder = async (folderData) => {
    try {
      await fetch(`${API_BASE}/api/folders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(folderData)
      })
      fetchFolders()
    } catch (error) {
      console.error('Error creating folder:', error)
    }
  }

  const handleRenameFolder = async (folderId) => {
    const newName = prompt('Enter new folder name:')
    if (!newName) return

    try {
      await fetch(`${API_BASE}/api/folders/${folderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      })
      fetchFolders()
    } catch (error) {
      console.error('Error renaming folder:', error)
    }
  }

  const handleDeleteFolder = async (folderId) => {
    if (!confirm('Delete this folder? Reports will be moved to parent folder.')) return

    try {
      await fetch(`${API_BASE}/api/folders/${folderId}?action=move_to_parent`, {
        method: 'DELETE'
      })
      fetchFolders()
      if (selectedFolderId === folderId) {
        setSelectedFolderId(null)
      }
    } catch (error) {
      console.error('Error deleting folder:', error)
    }
  }

  const handleDeleteReport = async (reportId) => {
    if (!confirm('Delete this report?')) return

    try {
      await fetch(`${API_BASE}/api/reports/saved/${reportId}`, {
        method: 'DELETE'
      })
      fetchSavedReports()
    } catch (error) {
      console.error('Error deleting report:', error)
    }
  }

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
        <div className="container mx-auto p-6">
          <h1 className="text-2xl font-bold mb-4">📊 Reports</h1>

          {/* Breadcrumb */}
          {selectedFolderId && (
            <nav className="text-sm text-gray-600 mb-4">
              <a onClick={() => setSelectedFolderId(null)} className="hover:underline cursor-pointer">🏠 All Reports</a>
              <span className="mx-2">›</span>
              <span>Current Folder</span>
            </nav>
          )}

          {/* Report Generator */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">Generate New Report</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dataset</label>
                <select
                  value={proc}
                  onChange={e => setProc(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  {datasets.map(d => <option key={d.name} value={d.name}>{d.title}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={e => setFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={e => setTo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                <input
                  value={branch}
                  onChange={e => setBranch(e.target.value)}
                  placeholder="PUNE"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
            </div>

            <div className="flex gap-3 items-center flex-wrap">
              <button
                onClick={run}
                disabled={loading}
                className="bg-purple-600 text-white px-6 py-2 rounded-md hover:bg-purple-700 disabled:bg-gray-300"
              >
                {loading ? 'Running...' : '▶ Generate'}
              </button>

              <button
                onClick={() => doExport('csv')}
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
              >
                📄 Export CSV
              </button>

              <button
                onClick={() => doExport('xlsx')}
                className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
              >
                📊 Export XLSX
              </button>

              <select
                value={chart}
                onChange={e => setChart(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="table">Table</option>
                <option value="line">Line Chart</option>
                <option value="bar">Bar Chart</option>
              </select>

              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Report name"
                className="px-3 py-2 border border-gray-300 rounded-md flex-1 min-w-[200px]"
              />

              <button
                onClick={doSave}
                className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700"
              >
                💾 Save Report
              </button>
            </div>
          </div>

          {/* Results */}
          {rows.length > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6 mb-6">
              <h3 className="text-lg font-semibold mb-4">Results ({rows.length} rows)</h3>

              {chart === 'table' ? (
                <div className="overflow-auto max-h-96">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        {rows[0] && Object.keys(rows[0]).map(c => (
                          <th key={c} className="px-4 py-2 text-left font-semibold">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i} className="border-t hover:bg-gray-50">
                          {Object.keys(rows[0] || {}).map(c => (
                            <td key={c} className="px-4 py-2">{String(r[c])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ChartView chart={chart} rows={rows} />
              )}
            </div>
          )}

          {/* Saved Reports */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4">
              Saved Reports {selectedFolderId ? 'in this folder' : ''}
            </h3>

            {savedReports.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No saved reports yet</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedReports.map(report => (
                  <div
                    key={report.id}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition"
                  >
                    <h4 className="font-semibold text-sm mb-2">{report.name}</h4>
                    <p className="text-xs text-gray-600 mb-2">{report.proc}</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDeleteReport(report.id)}
                        className="text-xs text-red-600 hover:text-red-800"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Folder Create Modal */}
      <FolderCreateModal
        open={createModalOpen}
        parentFolderId={parentFolderIdForCreate}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleSubmitFolder}
      />
    </section>
  )
}

function ChartView({ chart, rows }) {
  if (!rows.length) return <div className="text-gray-500 py-4">Run the report to see a chart.</div>

  let labels = []
  let values = []

  if (chart === 'line') {
    labels = rows.map(r => String(r.Day))
    values = rows.map(r => Number(r.Amount))
  } else {
    labels = rows.map(r => String(r.Branch))
    values = rows.map(r => Number(r.Amount))
  }

  const data = {
    labels,
    datasets: [{
      label: chart === 'line' ? 'Sales by Day' : 'Sales by Branch',
      data: values,
      backgroundColor: '#7C3AED',
      borderColor: '#7C3AED'
    }]
  }

  return (
    <div className="max-w-4xl">
      {chart === 'line' ? <Line data={data} /> : <Bar data={data} />}
    </div>
  )
}