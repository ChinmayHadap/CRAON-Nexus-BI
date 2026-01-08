import { useState } from 'react'

export function FolderCreateModal({
    open,
    parentFolderId,
    onClose,
    onSubmit
}) {
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const [colorTag, setColorTag] = useState('purple')

    const colors = [
        { name: 'purple', label: 'Purple', class: 'bg-purple-500' },
        { name: 'blue', label: 'Blue', class: 'bg-blue-500' },
        { name: 'green', label: 'Green', class: 'bg-green-500' },
        { name: 'yellow', label: 'Yellow', class: 'bg-yellow-500' },
        { name: 'red', label: 'Red', class: 'bg-red-500' },
        { name: 'gray', label: 'Gray', class: 'bg-gray-500' }
    ]

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!name.trim()) return

        onSubmit({
            name: name.trim(),
            description: description.trim(),
            parent_folder_id: parentFolderId,
            color_tag: colorTag
        })

        // Reset form
        setName('')
        setDescription('')
        setColorTag('purple')
        onClose()
    }

    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black bg-opacity-50"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
                <h2 className="text-xl font-bold mb-4">
                    {parentFolderId ? 'Create Subfolder' : 'Create New Folder'}
                </h2>

                <form onSubmit={handleSubmit}>
                    {/* Folder Name */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Folder Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g., Sales Reports, Q4 2025"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                            autoFocus
                            required
                        />
                    </div>

                    {/* Description */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description (optional)
                        </label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="Brief description of this folder..."
                            rows="3"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                    </div>

                    {/* Color Tag */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Color Tag
                        </label>
                        <div className="flex gap-2">
                            {colors.map(color => (
                                <button
                                    key={color.name}
                                    type="button"
                                    onClick={() => setColorTag(color.name)}
                                    className={`w-10 h-10 rounded-md ${color.class} ${colorTag === color.name
                                            ? 'ring-2 ring-offset-2 ring-gray-800'
                                            : 'opacity-60 hover:opacity-100'
                                        }`}
                                    title={color.label}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!name.trim()}
                            className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                        >
                            Create Folder
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
