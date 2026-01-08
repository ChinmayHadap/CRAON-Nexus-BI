import { useState } from 'react'

export function FolderTree({
    folders,
    selectedFolderId,
    onSelectFolder,
    onCreateFolder,
    onRenameFolder,
    onDeleteFolder
}) {
    return (
        <div className="folder-tree bg-white border border-gray-200 rounded-lg p-3">
            <div className="mb-2 flex justify-between items-center">
                <h3 className="text-sm font-semibold text-gray-700">Folders</h3>
                <button
                    onClick={() => onCreateFolder(null)}
                    className="text-xs bg-purple-600 text-white px-2 py-1 rounded hover:bg-purple-700"
                    title="Create root folder"
                >
                    + New
                </button>
            </div>

            {/* Root folder - All Reports */}
            <div
                className={`folder-node flex items-center px-2 py-1.5 rounded cursor-pointer hover:bg-gray-100 ${selectedFolderId === null ? 'bg-purple-100 text-purple-700 font-medium' : ''
                    }`}
                onClick={() => onSelectFolder(null)}
            >
                <span className="mr-2">🏠</span>
                <span className="text-sm">All Reports</span>
            </div>

            <div className="mt-1">
                {folders.map(folder => (
                    <FolderTreeNode
                        key={folder.id}
                        folder={folder}
                        level={0}
                        selectedFolderId={selectedFolderId}
                        onSelectFolder={onSelectFolder}
                        onCreateFolder={onCreateFolder}
                        onRenameFolder={onRenameFolder}
                        onDeleteFolder={onDeleteFolder}
                    />
                ))}
            </div>

            {folders.length === 0 && (
                <div className="text-xs text-gray-400 text-center py-4">
                    No folders yet
                </div>
            )}
        </div>
    )
}

function FolderTreeNode({
    folder,
    level,
    selectedFolderId,
    onSelectFolder,
    onCreateFolder,
    onRenameFolder,
    onDeleteFolder
}) {
    const [expanded, setExpanded] = useState(true)
    const [menuOpen, setMenuOpen] = useState(false)

    const hasChildren = folder.children && folder.children.length > 0
    const isSelected = String(selectedFolderId) === String(folder.id)

    const colorClasses = {
        purple: 'bg-purple-100 border-purple-300',
        blue: 'bg-blue-100 border-blue-300',
        green: 'bg-green-100 border-green-300',
        yellow: 'bg-yellow-100 border-yellow-300',
        red: 'bg-red-100 border-red-300',
        gray: 'bg-gray-100 border-gray-300'
    }

    const colorClass = colorClasses[folder.color_tag] || colorClasses.purple

    return (
        <div>
            <div
                className={`folder-node flex items-center px-2 py-1.5 rounded cursor-pointer hover:bg-gray-100 relative ${isSelected ? 'bg-purple-100 font-medium' : ''
                    }`}
                style={{ paddingLeft: `${level * 16 + 8}px` }}
            >
                {/* Expand/Collapse Button */}
                {hasChildren && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation()
                            setExpanded(!expanded)
                        }}
                        className="mr-1 text-gray-500 hover:text-gray-700 w-4 h-4 flex items-center justify-center"
                    >
                        {expanded ? '▼' : '▶'}
                    </button>
                )}

                {/* Folder Icon with Color Tag */}
                <div
                    className={`w-3 h-3 rounded-sm mr-2 border ${colorClass} ${hasChildren ? '' : 'ml-5'
                        }`}
                    title={folder.color_tag}
                />

                {/* Folder Name */}
                <span
                    className="flex-1 text-sm truncate"
                    onClick={() => onSelectFolder(folder.id)}
                    title={folder.description || folder.name}
                >
                    {folder.name}
                </span>

                {/* Menu Button */}
                <button
                    onClick={(e) => {
                        e.stopPropagation()
                        setMenuOpen(!menuOpen)
                    }}
                    className="ml-2 text-gray-400 hover:text-gray-600 px-1"
                >
                    ⋮
                </button>

                {/* Context Menu */}
                {menuOpen && (
                    <>
                        <div
                            className="fixed inset-0 z-10"
                            onClick={() => setMenuOpen(false)}
                        />
                        <div className="absolute right-0 top-8 bg-white shadow-lg rounded-md py-1 z-20 min-w-[160px] border border-gray-200">
                            <button
                                onClick={() => {
                                    onCreateFolder(folder.id)
                                    setMenuOpen(false)
                                }}
                                className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                            >
                                📁 New Subfolder
                            </button>
                            <button
                                onClick={() => {
                                    onRenameFolder(folder.id)
                                    setMenuOpen(false)
                                }}
                                className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                            >
                                ✏️ Rename
                            </button>
                            <div className="border-t my-1" />
                            <button
                                onClick={() => {
                                    onDeleteFolder(folder.id)
                                    setMenuOpen(false)
                                }}
                                className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                                🗑️ Delete
                            </button>
                        </div>
                    </>
                )}
            </div>

            {/* Child Folders */}
            {expanded && hasChildren && (
                <div>
                    {folder.children.map(child => (
                        <FolderTreeNode
                            key={child.id}
                            folder={child}
                            level={level + 1}
                            selectedFolderId={selectedFolderId}
                            onSelectFolder={onSelectFolder}
                            onCreateFolder={onCreateFolder}
                            onRenameFolder={onRenameFolder}
                            onDeleteFolder={onDeleteFolder}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}
