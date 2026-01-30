import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { DashboardTile } from '../components/DashboardTile'
import { DashboardSlicers } from '../components/DashboardSlicers'
import FavoritesSidebar from '../components/FavoritesSidebar'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

export default function Dashboards() {
  const { token } = useAuth()
  const [dashboards, setDashboards] = useState([])
  const [selectedDashboard, setSelectedDashboard] = useState(null)
  const [tiles, setTiles] = useState([]) // Changed from tileData to tiles array
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)  // F-010: Error state

  // Global slicers state
  const [slicers, setSlicers] = useState({
    fromDate: '2025-12-01',
    toDate: '2026-01-07',
    branch: '',
    gstin: ''
  })

  // Fetch dashboards on mount
  useEffect(() => {
    if (token) {
      fetchDashboards()
      fetchBranches()
    }
  }, [token])

  // Fetch dashboard data when selected dashboard or slicers change
  useEffect(() => {
    if (selectedDashboard && token) {
      fetchDashboardData()
    }
  }, [selectedDashboard, slicers, token])

  const fetchDashboards = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` }
      const response = await fetch(`${API_BASE}/api/dashboards`, { headers })
      const data = await response.json()
      // Unwrap data
      const payload = data.data || data
      setDashboards(Array.isArray(payload) ? payload : [])
      if (payload.length > 0 && !selectedDashboard) {
        setSelectedDashboard(payload[0])
      }
    } catch (error) {
      console.error('Error fetching dashboards:', error)
      setDashboards([])
    }
  }

  const fetchBranches = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` }
      const response = await fetch(`${API_BASE}/api/meta/branches`, { headers })
      const data = await response.json()
      setBranches(data.data || data)
    } catch (error) {
      console.error('Error fetching branches:', error)
    }
  }

  const fetchDashboardData = async () => {
    if (!selectedDashboard || !token) return

    setLoading(true)
    setError(null)
    setTiles([])

    try {
      const headers = { Authorization: `Bearer ${token}` }
      // 1. Fetch widget definitions first (Layout)
      const widgetsRes = await fetch(`${API_BASE}/api/dashboards/${selectedDashboard.id}/widgets`, { headers })
      if (!widgetsRes.ok) throw new Error('Failed to load dashboard widgets')

      const widgetsData = await widgetsRes.json()
      const widgets = widgetsData.data || widgetsData || []

      if (widgets.length === 0) {
        setTiles([])
        setLoading(false)
        return
      }

      // 2. Initialize tiles with loading state
      const initialTiles = widgets.map(w => ({
        widgetId: w.wid, // API returns 'wid'
        title: 'Loading...',
        loading: true,
        data: null,
        visualType: 'table',
        layout: w.layout
      }))
      setTiles(initialTiles)
      setLoading(false) // Stop global loading, show tiles in loading state

      // 3. Parallel Fetching: Fire requests for each widget
      widgets.forEach(w => {
        const params = new URLSearchParams()
        if (slicers.fromDate) params.append('fromDate', slicers.fromDate)
        if (slicers.toDate) params.append('toDate', slicers.toDate)
        if (slicers.branch) params.append('branch', slicers.branch)
        if (slicers.gstin) params.append('gstin', slicers.gstin)

        fetch(`${API_BASE}/api/dashboards/${selectedDashboard.id}/widgets/${w.wid}/data?${params}`, { headers })
          .then(res => res.json())
          .then(wrapped => {
            const data = wrapped.data || wrapped
            setTiles(prev => prev.map(t =>
              t.widgetId === w.wid ? { ...t, ...data, loading: false } : t
            ))
          })
          .catch(err => {
            console.error(`Error loading widget ${w.wid}:`, err)
            setTiles(prev => prev.map(t =>
              t.widgetId === w.wid ? { ...t, loading: false, error: 'Failed to load data' } : t
            ))
          })
      })

    } catch (err) {
      console.error('Error fetching dashboard layout:', err)
      setError('Failed to load dashboard layout')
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
      const headers = { Authorization: `Bearer ${token}` }
      await fetch(
        `${API_BASE}/api/dashboards/${selectedDashboard.id}/widgets/${tile.widgetId}`,
        { method: 'DELETE', headers }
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
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
      const response = await fetch(`${API_BASE}/api/dashboards`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name })
      })
      const data = await response.json()
      const newDashboard = data.data || data
      setDashboards([...dashboards, newDashboard])
      setSelectedDashboard(newDashboard)
    } catch (error) {
      console.error('Error creating dashboard:', error)
    }
  }

  return (
    <section className="flex h-screen overflow-hidden">
      {/* Sidebar Area */}
      <aside className="w-64 border-r border-gray-200 p-4 overflow-y-auto bg-gray-50 hidden md:block">
        <h2 className="text-xl font-bold mb-6 text-gray-700">Dashboards</h2>
        <FavoritesSidebar />
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-white">
        <div className="container mx-auto p-6">
          <div className="mb-6 flex justify-between items-center md:hidden">
            <h1 className="text-2xl font-bold">📊 Dashboards</h1>
            <button onClick={createNewDashboard} className="bg-green-600 text-white px-3 py-1 rounded">+ New</button>
          </div>

          {/* Original Dashboard Selector Logic for Main Content */}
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
              className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition hidden md:block"
            >
              ➕ New Dashboard
            </button>
          </div>

          {/* ... Rest of Dashboard Content ... */}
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

              {/* Error Display (F-010) */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                  <div className="flex items-center">
                    <span className="text-red-600 font-semibold mr-2">⚠️ Error:</span>
                    <span className="text-red-700">{error}</span>
                    <button
                      onClick={() => setError(null)}
                      className="ml-auto text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {/* Loading State */}
              {loading && (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-purple-600 border-t-transparent"></div>
                  <p className="mt-2 text-gray-600">Loading tiles...</p>
                </div>
              )}

              {/* Tile Grid */}
              {!loading && (
                <>
                  {tiles.length === 0 ? (
                    <div className="text-center py-12 bg-gray-50 rounded-lg">
                      <p className="text-gray-500 text-lg mb-2">No widgets in this dashboard yet.</p>
                      <p className="text-gray-400 text-sm">
                        Go to Reports → Generate Report → Save → Pin to Dashboard
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {tiles.map(tile => {
                        // Render loading state or error state or tile
                        if (tile.loading) {
                          return (
                            <div key={tile.widgetId} className="bg-white rounded-lg shadow p-6 flex items-center justify-center h-64">
                              <div className="animate-spin rounded-full h-8 w-8 border-4 border-purple-600 border-t-transparent"></div>
                            </div>
                          )
                        }
                        if (tile.error) {
                          return (
                            <div key={tile.widgetId} className="bg-red-50 border border-red-200 rounded-lg p-6 h-64 flex flex-col items-center justify-center">
                              <p className="text-red-600 font-semibold mb-2">Error loading tile</p>
                              <p className="text-red-500 text-sm text-center">{tile.error}</p>
                              <button onClick={() => fetchDashboardData()} className="mt-2 text-sm text-blue-600 hover:underline">Retry</button>
                            </div>
                          )
                        }
                        return (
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
                      })}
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
        </div>
      </main>
    </section>
  )
}