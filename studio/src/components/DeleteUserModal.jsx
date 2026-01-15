import './DeleteUserModal.css'

export default function DeleteUserModal({ open, onClose, onConfirm, username }) {
    if (!open) return null

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content delete-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>⚠️ Delete User?</h2>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <div className="modal-body">
                    <p>
                        Are you sure you want to delete user <strong>"{username}"</strong>?
                    </p>
                    <p className="warning-text">
                        This action cannot be undone.
                    </p>
                </div>

                <div className="modal-actions">
                    <button onClick={onClose} className="btn-cancel">
                        Cancel
                    </button>
                    <button onClick={onConfirm} className="btn-delete-confirm">
                        Delete User
                    </button>
                </div>
            </div>
        </div>
    )
}
