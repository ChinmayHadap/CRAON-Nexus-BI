import { useEffect, useState } from 'react'
import { DashboardTile } from '../components/DashboardTile'
import { DashboardSlicers } from '../components/DashboardSlicers'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

export default function Dashboards() {
  const [dashboards, setDashboards] = useState([])
  const [selectedDashboard, setSelectedDashboard] = useState(null)
  const [tileData, setTileData] = useState(null)
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(false)

  // Global slicers state
  const [slicers, setSlicers] = useState({
    fromDate: '2025-12-01',
    toDate: '2026-01-07',
    branch: '',
    gstin: ''
  })

  // Fetch dashboards on mount
  useEffect(() => {
    fetchDashboards()
    fetchBranches()
  }, [])

  // Fetch dashboard data when selected dashboard or slicers change
  useEffect(() => {
    if (selectedDashboard) {
      fetchDashboardData()
    }
  }, [selectedDashboard, slicers])

  const fetchDashboards = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/dashboards`)
      const data = await response.json()
      setDashboards(data)
      if (data.length > 0 && !selectedDashboard) {
        setSelectedDashboard(data[0])
      }
    } catch (error) {
      console.error('Error fetching dashboards:', error)
    }
  }

  const fetchBranches = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/meta/branches`)
      const data = await response.json()
      setBranches(data)
    } catch (error) {
      console.error('Error fetching branches:', error)
    }
  }

  const fetchDashboardData = async () => {
    if (!selectedDashboard) return

    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (slicers.fromDate) params.append('fromDate', slicers.fromDate)
      if (slicers.toDate) params.append('toDate', slicers.toDate)
      if (slicers.branch) params.append('branch', slicers.branch)
      if (slicers.gstin) params.append('gstin', slicers.gstin)

      const response = await fetch(
        `${API_BASE}/api/dashboards/${selectedDashboard.id}/data?${params}`
      )
      const data = await response.json()
      setTileData(data)
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
      setTileData(null)
    } finally {
      setLoading(false)
    }
  }

  const handleRefreshAll = () => {
    fetchDashboardData()
  }

  const handleTileEdit = (tile) => {
    alert(`Edit functionality coming soon for: ${tile.title}`)
  }

  const handleTileRemove = async (tile) => {
    if (!confirm(`Remove "${tile.title}" from dashboard?`)) return

    try {
      await fetch(
        `${API_BASE}/api/dashboards/${selectedDashboard.id}/widgets/${tile.widgetId}`,
        { method: 'DELETE' }
      )
      fetchDashboardData() // Refresh
    } catch (error) {
      console.error('Error removing tile:', error)
    }
  }

  const handleDrillDown = ({ label, probableKey }) => {
    if (!probableKey) return

    setSlicers(prev => {
      const next = { ...prev }
      if (probableKey === 'branch') next.branch = label
      if (probableKey === 'gstin') next.gstin = label
      if (probableKey === 'date') {
        next.fromDate = label
        next.toDate = label
      }
      return next
    })
  }

  const handleTileRefresh = () => {
    fetchDashboardData()
  }

  const handleTileExport = (tile, format) => {
    alert(`Export ${format.toUpperCase()} functionality coming soon for: ${tile.title}`)
  }

  const handleTitleClick = (tile) => {
    alert(`Navigate to full report view for: ${tile.title}`)
  }

  const createNewDashboard = async () => {
    const name = prompt('Enter dashboard name:')
    if (!name) return

    try {
      const response = await fetch(`${API_BASE}/api/dashboards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      })
      const newDashboard = await response.json()
      setDashboards([...dashboards, newDashboard])
      setSelectedDashboard(newDashboard)
    } catch (error) {
      console.error('Error creating dashboard:', error)
    }
  }

  return (
    <section className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-4">📊 Dashboards</h1>

        {/* Dashboard Selector */}
        <div className="flex items-center gap-4 mb-4">
          <div className="flex-1">
            {dashboards.length > 0 ? (
              <div className="flex gap-2 flex-wrap">
                {dashboards.map(db => (
                  <button
                    key={db.id}
                    onClick={() => setSelectedDashboard(db)}
                    className={`px-4 py-2 rounded-md transition ${selectedDashboard?.id === db.id
                      ? 'bg-purple-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                  >
                    {db.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-gray-500">No dashboards yet.</p>
            )}
          </div>

          <button
            onClick={createNewDashboard}
            className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition"
          >
            ➕ New Dashboard
          </button>
        </div>
      </div>

      {selectedDashboard ? (
        <>
          <h2 className="text-xl font-semibold mb-4">{selectedDashboard.name}</h2>

          {/* Global Slicers */}
          <DashboardSlicers
            fromDate={slicers.fromDate}
            toDate={slicers.toDate}
            branch={slicers.branch}
            gstin={slicers.gstin}
            branches={branches}
            onFromDateChange={date => setSlicers({ ...slicers, fromDate: date })}
            onToDateChange={date => setSlicers({ ...slicers, toDate: date })}
            onBranchChange={branch => setSlicers({ ...slicers, branch })}
            onGstinChange={gstin => setSlicers({ ...slicers, gstin })}
            onRefreshAll={handleRefreshAll}
          />

          {/* Loading State */}
          {loading && (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-purple-600 border-t-transparent"></div>
              <p className="mt-2 text-gray-600">Loading tiles...</p>
            </div>
          )}

          {/* Tile Grid */}
          {!loading && tileData && (
            <>
              {tileData.tiles.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-lg">
                  <p className="text-gray-500 text-lg mb-2">No widgets in this dashboard yet.</p>
                  <p className="text-gray-400 text-sm">
                    Go to Reports → Generate Report → Save → Pin to Dashboard
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {tileData.tiles.map(tile => (
                    tile.error ? (
                      <div key={tile.widgetId} className="bg-red-50 border border-red-200 rounded-lg p-4">
                        <p className="text-red-600 font-semibold">Error loading tile</p>
                        <p className="text-red-500 text-sm">{tile.error}</p>
                      </div>
                    ) : (
                      <DashboardTile
                        key={tile.widgetId}
                        widgetId={tile.widgetId}
                        title={tile.title}
                        visualType={tile.visualType}
                        data={tile.data}
                        timestamp={tile.timestamp}
                        onEdit={() => handleTileEdit(tile)}
                        onRemove={() => handleTileRemove(tile)}
                        onRefresh={handleTileRefresh}
                        onExport={(fmt) => handleTileExport(tile, fmt)}
                        onTitleClick={() => handleTitleClick(tile)}
                        onDrillDown={handleDrillDown}
                      />
                    )
                  ))}
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <p className="text-gray-500 text-lg mb-2">No dashboards available.</p>
          <p className="text-gray-400 text-sm mb-4">
            Create your first dashboard to get started!
          </p>
          <button
            onClick={createNewDashboard}
            className="bg-purple-600 text-white px-6 py-3 rounded-md hover:bg-purple-700 transition"
          >
            ➕ Create Dashboard
          </button>
        </div>
      )}
    </section>
  )
}