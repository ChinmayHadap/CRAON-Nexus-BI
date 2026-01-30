import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import ScheduleFormModal from '../components/ScheduleFormModal'
import './ScheduledReports.css'

export default function ScheduledReports() {
    const { token, user } = useAuth()
    const [schedules, setSchedules] = useState([])
    const [reports, setReports] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [showModal, setShowModal] = useState(false)
    const [editingSchedule, setEditingSchedule] = useState(null)

    // RBAC Check
    const canManage = user?.role === 'Admin' || user?.role === 'Developer'
    const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000'

    useEffect(() => {
        if (canManage) {
            fetchSchedules()
            fetchReports()
        }
    }, [canManage])

    async function fetchSchedules() {
        try {
            const res = await fetch(`${API_BASE}/api/scheduled-reports`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
            if (!res.ok) throw new Error('Failed to fetch schedules')
            const data = await res.json()
            setSchedules(data.data || data)
            setLoading(false)
        } catch (err) {
            setError(err.message)
            setLoading(false)
        }
    }

    async function fetchReports() {
        try {
            const res = await fetch(`${API_BASE}/api/reports`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
            if (!res.ok) throw new Error('Failed to fetch reports')
            const data = await res.json()
            setReports(data.data || data)
        } catch (err) {
            console.error(err)
        }
    }

    async function handleCreate(payload) {
        try {
            const res = await fetch(`${API_BASE}/api/scheduled-reports`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            })

            if (!res.ok) {
                const err = await res.json()
                return { success: false, error: err.error }
            }

            fetchSchedules()
            return { success: true }
        } catch (err) {
            return { success: false, error: err.message }
        }
    }

    async function handleUpdate(payload) {
        try {
            const res = await fetch(`${API_BASE}/api/scheduled-reports/${editingSchedule.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            })

            if (!res.ok) {
                const err = await res.json()
                return { success: false, error: err.error }
            }

            fetchSchedules()
            return { success: true }
        } catch (err) {
            return { success: false, error: err.message }
        }
    }

    async function handleDelete(id) {
        if (!confirm('Are you sure you want to delete this schedule?')) return

        try {
            await fetch(`${API_BASE}/api/scheduled-reports/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            })
            fetchSchedules()
        } catch (err) {
            alert('Failed to delete schedule')
        }
    }

    async function handleRunNow(id) {
        if (!confirm('Run this report immediately?')) return

        try {
            const res = await fetch(`${API_BASE}/api/scheduled-reports/${id}/run`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            })
            if (res.ok) {
                alert('Job started successfully')
            } else {
                alert('Failed to start job')
            }
        } catch (err) {
            alert('Error running job')
        }
    }

    if (!canManage) {
        return <div className="p-8 text-center">Access Denied</div>
    }

    return (
        <div className="schedules-page">
            <div className="page-header">
                <div className="header-title">
                    <h1>📅 Scheduled Reports</h1>
                    <p className="subtitle">Automated report delivery via Email</p>
                </div>
                <button
                    className="btn-create"
                    onClick={() => { setEditingSchedule(null); setShowModal(true); }}
                >
                    + New Schedule
                </button>
            </div>

            {loading ? (
                <div className="loading">Loading schedules...</div>
            ) : error ? (
                <div className="error">{error}</div>
            ) : (
                <div className="schedules-table-container">
                    <table className="schedules-table">
                        <thead>
                            <tr>
                                <th>Report</th>
                                <th>Schedule</th>
                                <th>Recipients</th>
                                <th>Status</th>
                                <th>Format</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {schedules.map(job => (
                                <tr key={job.id}>
                                    <td>
                                        <div className="job-report">
                                            {reports.find(r => r.id === job.report_id)?.name || `Report #${job.report_id}`}
                                        </div>
                                        <div className="job-desc">{job.schedule_description}</div>
                                    </td>
                                    <td>
                                        <span className="cron-badge">{job.schedule}</span>
                                    </td>
                                    <td>
                                        <div className="recipients-list">
                                            {job.recipients.join(', ')}
                                        </div>
                                    </td>
                                    <td>
                                        <span className={`status-badge ${job.is_active ? 'active' : 'inactive'}`}>
                                            {job.is_active ? 'Active' : 'Paused'}
                                        </span>
                                    </td>
                                    <td>{job.format.toUpperCase()}</td>
                                    <td>
                                        <div className="actions">
                                            <button
                                                className="btn-icon"
                                                title="Run Now"
                                                onClick={() => handleRunNow(job.id)}
                                            >
                                                ▶️
                                            </button>
                                            <button
                                                className="btn-icon"
                                                title="Edit"
                                                onClick={() => { setEditingSchedule(job); setShowModal(true); }}
                                            >
                                                ✏️
                                            </button>
                                            <button
                                                className="btn-icon delete"
                                                title="Delete"
                                                onClick={() => handleDelete(job.id)}
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {schedules.length === 0 && (
                                <tr>
                                    <td colSpan="6" className="text-center p-8 text-gray-500">
                                        No scheduled reports found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <ScheduleFormModal
                open={showModal}
                onClose={() => setShowModal(false)}
                onSubmit={editingSchedule ? handleUpdate : handleCreate}
                schedule={editingSchedule}
                reports={reports}
            />
        </div>
    )
}
