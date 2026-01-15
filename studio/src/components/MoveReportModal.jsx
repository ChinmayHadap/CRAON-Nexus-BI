import React, { useState, useEffect } from 'react'

export function MoveReportModal({ open, onClose, report, folders, onMove }) {
    const [selectedFolderId, setSelectedFolderId] = useState('')

    useEffect(() => {
        if (open && report) {
            setSelectedFolderId(report.folder_id || '')
        }
    }, [open, report])

    if (!open) return null

    const handleSubmit = () => {
        onMove(report.id, selectedFolderId || null)
        onClose()
    }

    // Flatten folder tree for dropdown
    const flattenFolders = (nodes, depth = 0) => {
        let options = []
        nodes.forEach(node => {
            options.push({
                id: node.id,
                name: node.name,
                depth
            })
            if (node.children && node.children.length > 0) {
                options = [...options, ...flattenFolders(node.children, depth + 1)]
            }
        })
        return options
    }

    // Since we receive a tree, we need to flatten it for the select input
    // But `folders` prop might be a flat list or tree depending on how parent passes it.
    // In Reports.jsx, `folders` is flat list from API? No, the API returns { folders: tree }.
    // BUT Reports.jsx says `setFolders(data.folders || [])`.
    // Let's assume Reports.jsx could be passing either.
    // Wait, the API `/api/folders` returns a tree structure in `folders` property.
    // The `flattenFolders` helper above assumes a tree structure. 

    const flatOptions = Array.isArray(folders) ? flattenFolders(folders) : []

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-96 max-w-full shadow-xl">
                <h3 className="text-lg font-semibold mb-4">Move Report</h3>

                <div className="mb-4">
                    <p className="text-sm text-gray-600 mb-2">
                        Move <strong>{report?.name}</strong> to:
                    </p>

                    <select
                        value={selectedFolderId}
                        onChange={e => setSelectedFolderId(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                        <option value="">(Root Folder)</option>
                        {flatOptions.map(f => (
                            <option key={f.id} value={f.id}>
                                {'\u00A0\u00A0'.repeat(f.depth)}📁 {f.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex justify-end gap-2">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-md"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700"
                    >
                        Move
                    </button>
                </div>
            </div>
        </div>
    )
}
