import { useState, useEffect } from 'react'
import './ScheduleFormModal.css'

export default function ScheduleFormModal({ open, onClose, onSubmit, schedule = null, reports = [] }) {
    const isEdit = !!schedule
    const [formData, setFormData] = useState({
        report_id: '',
        schedule: '0 9 * * *',
        schedule_description: '',
        format: 'pdf',
        recipients: '',
        subject: '',
        is_active: true
    })
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (schedule) {
            setFormData({
                report_id: schedule.report_id,
                schedule: schedule.schedule,
                schedule_description: schedule.schedule_description || '',
                format: schedule.format || 'pdf',
                recipients: Array.isArray(schedule.recipients) ? schedule.recipients.join(', ') : schedule.recipients,
                subject: schedule.subject || '',
                is_active: schedule.is_active
            })
        } else {
            setFormData({
                report_id: reports.length > 0 ? reports[0].id : '',
                schedule: '0 9 * * *',
                schedule_description: '',
                format: 'pdf',
                recipients: '',
                subject: '',
                is_active: true
            })
        }
    }, [schedule, reports])

    async function handleSubmit(e) {
        e.preventDefault()
        setError('')

        if (!formData.report_id || !formData.schedule || !formData.recipients) {
            setError('Report, Schedule, and Recipients are required')
            return
        }

        setLoading(true)

        const payload = {
            ...formData,
            recipients: formData.recipients.split(',').map(e => e.trim()).filter(Boolean)
        }

        const result = await onSubmit(payload)
        setLoading(false)

        if (result.success) {
            onClose()
        } else {
            setError(result.error)
        }
    }

    if (!open) return null

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>{isEdit ? 'Edit Schedule' : 'Schedule New Report'}</h2>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <form onSubmit={handleSubmit} className="modal-form">
                    {error && (
                        <div className="error-message">{error}</div>
                    )}

                    <div className="form-group">
                        <label>Report *</label>
                        <select
                            value={formData.report_id}
                            onChange={(e) => setFormData({ ...formData, report_id: e.target.value })}
                            required
                        >
                            <option value="">Select a report...</option>
                            {reports.map(r => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-row">
                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Cron Schedule *</label>
                            <input
                                type="text"
                                value={formData.schedule}
                                onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                                placeholder="0 9 * * *"
                                required
                            />
                            <small className="help-text">e.g., 0 9 * * 1 (Mon 9AM)</small>
                        </div>

                        <div className="form-group" style={{ flex: 1 }}>
                            <label>Format</label>
                            <select
                                value={formData.format}
                                onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                            >
                                <option value="pdf">PDF</option>
                                {/* <option value="excel">Excel</option> */}
                                {/* <option value="csv">CSV</option> */}
                            </select>
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Description (Optional)</label>
                        <input
                            type="text"
                            value={formData.schedule_description}
                            onChange={(e) => setFormData({ ...formData, schedule_description: e.target.value })}
                            placeholder="e.g. Weekly Sales Report"
                        />
                    </div>

                    <div className="form-group">
                        <label>Recipients * (comma separated)</label>
                        <input
                            type="text"
                            value={formData.recipients}
                            onChange={(e) => setFormData({ ...formData, recipients: e.target.value })}
                            placeholder="manager@example.com, team@example.com"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Email Subject</label>
                        <input
                            type="text"
                            value={formData.subject}
                            onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                            placeholder="Defaults to report name"
                        />
                    </div>

                    <div className="form-group">
                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                checked={formData.is_active}
                                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                            />
                            <span>Active</span>
                        </label>
                    </div>

                    <div className="modal-actions">
                        <button type="button" onClick={onClose} className="btn-cancel">
                            Cancel
                        </button>
                        <button type="submit" className="btn-submit" disabled={loading}>
                            {loading ? 'Saving...' : (isEdit ? 'Update Schedule' : 'Create Schedule')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
