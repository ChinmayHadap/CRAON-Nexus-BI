import React, { useState, useEffect, useRef } from 'react'

/**
 * MultiSelect Dropdown Component
 * @param {Array} options - Array of objects { label, value } or strings
 * @param {Array} value - Array of selected values
 * @param {Function} onChange - Callback (newValueArray)
 * @param {String} placeholder - Placeholder text
 */
export default function MultiSelect({ options = [], value = [], onChange, placeholder = 'Select...' }) {
    const [isOpen, setIsOpen] = useState(false)
    const [searchTerm, setSearchTerm] = useState('')
    const containerRef = useRef(null)

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    // Normalize options to { label, value }
    const normalizedOptions = options.map(opt =>
        typeof opt === 'string' ? { label: opt, value: opt } : opt
    )

    const filteredOptions = normalizedOptions.filter(opt =>
        opt.label.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const handleSelect = (optValue) => {
        if (value.includes(optValue)) {
            onChange(value.filter(v => v !== optValue))
        } else {
            onChange([...value, optValue])
        }
    }

    const handleSelectAll = () => {
        if (value.length === normalizedOptions.length) {
            onChange([])
        } else {
            onChange(normalizedOptions.map(o => o.value))
        }
    }

    return (
        <div className="relative w-full" ref={containerRef}>
            {/* Trigger Button */}
            <div
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white cursor-pointer flex justify-between items-center min-h-[38px]"
                onClick={() => setIsOpen(!isOpen)}
            >
                <div className="flex flex-wrap gap-1">
                    {value.length === 0 ? (
                        <span className="text-gray-400">{placeholder}</span>
                    ) : value.length > 3 ? (
                        <span className="bg-purple-100 text-purple-800 text-xs px-2 py-0.5 rounded-full font-medium">
                            {value.length} selected
                        </span>
                    ) : (
                        value.map(v => {
                            const label = normalizedOptions.find(o => o.value === v)?.label || v
                            return (
                                <span key={v} className="bg-purple-100 text-purple-800 text-xs px-2 py-0.5 rounded-full flex items-center">
                                    {label}
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleSelect(v); }}
                                        className="ml-1 text-purple-600 hover:text-purple-900 font-bold"
                                    >
                                        ×
                                    </button>
                                </span>
                            )
                        })
                    )}
                </div>
                <span className="text-gray-400 text-xs ml-2">▼</span>
            </div>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-hidden flex flex-col">
                    {/* Search & Actions */}
                    <div className="p-2 border-b border-gray-100 flex flex-col gap-2 sticky top-0 bg-white">
                        <input
                            type="text"
                            placeholder="Search..."
                            className="w-full px-2 py-1 text-sm border border-gray-200 rounded"
                            value={searchTerm}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <div className="flex justify-between text-xs text-blue-600">
                            <button onClick={handleSelectAll}>
                                {value.length === normalizedOptions.length ? 'Deselect All' : 'Select All'}
                            </button>
                            <button onClick={() => onChange([])}>Clear</button>
                        </div>
                    </div>

                    {/* Options List */}
                    <div className="overflow-y-auto flex-1">
                        {filteredOptions.length === 0 ? (
                            <div className="p-2 text-gray-400 text-sm text-center">No options found</div>
                        ) : (
                            filteredOptions.map(opt => (
                                <div
                                    key={opt.value}
                                    className={`px-3 py-2 text-sm cursor-pointer flex items-center hover:bg-purple-50 ${value.includes(opt.value) ? 'bg-purple-50 font-medium' : ''}`}
                                    onClick={() => handleSelect(opt.value)}
                                >
                                    <input
                                        type="checkbox"
                                        checked={value.includes(opt.value)}
                                        readOnly
                                        className="mr-2 h-4 w-4 text-purple-600 rounded border-gray-300 focus:ring-purple-500"
                                    />
                                    {opt.label}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
