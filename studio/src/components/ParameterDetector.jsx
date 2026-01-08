/**
 * Parameter Detector Component
 * Shows detected parameters with editable types
 */
export function ParameterDetector({ parameters, onParametersChange }) {
    const handleTypeChange = (index, newType) => {
        const updated = [...parameters]
        updated[index].type = newType
        onParametersChange(updated)
    }

    const handleRequiredChange = (index, required) => {
        const updated = [...parameters]
        updated[index].required = required
        onParametersChange(updated)
    }

    const handleDefaultChange = (index, defaultValue) => {
        const updated = [...parameters]
        updated[index].defaultValue = defaultValue || null
        onParametersChange(updated)
    }

    if (parameters.length === 0) {
        return (
            <div className="border border-gray-200 rounded-md p-4 bg-gray-50">
                <p className="text-gray-500 text-sm">
                    No parameters detected. Use <code className="bg-gray-200 px-1 rounded">@ParameterName</code> syntax in SQL.
                </p>
                <p className="text-gray-400 text-xs mt-1">
                    Example: WHERE DocDate &gt;= @FromDate AND Branch = @BranchCode
                </p>
            </div>
        )
    }

    return (
        <div className="border border-gray-200 rounded-md p-4">
            <h3 className="font-semibold mb-3">
                Detected Parameters ({parameters.length})
            </h3>

            <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-3 py-2 text-left font-semibold">Parameter</th>
                            <th className="px-3 py-2 text-left font-semibold">Type</th>
                            <th className="px-3 py-2 text-left font-semibold">Required</th>
                            <th className="px-3 py-2 text-left font-semibold">Default Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {parameters.map((param, idx) => (
                            <tr key={idx} className="border-t hover:bg-gray-50">
                                <td className="px-3 py-2">
                                    <code className="bg-purple-100 text-purple-700 px-2 py-1 rounded font-mono text-xs">
                                        @{param.name}
                                    </code>
                                </td>
                                <td className="px-3 py-2">
                                    <select
                                        value={param.type}
                                        onChange={e => handleTypeChange(idx, e.target.value)}
                                        className="px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    >
                                        <option value="string">String</option>
                                        <option value="number">Number</option>
                                        <option value="date">Date</option>
                                        <option value="boolean">Boolean</option>
                                    </select>
                                </td>
                                <td className="px-3 py-2">
                                    <input
                                        type="checkbox"
                                        checked={param.required}
                                        onChange={e => handleRequiredChange(idx, e.target.checked)}
                                        className="w-4 h-4 text-purple-600"
                                    />
                                </td>
                                <td className="px-3 py-2">
                                    <input
                                        type="text"
                                        value={param.defaultValue || ''}
                                        onChange={e => handleDefaultChange(idx, e.target.value)}
                                        placeholder="Optional"
                                        className="px-2 py-1 border border-gray-300 rounded w-full text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                                    />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="mt-3 text-xs text-gray-500">
                <p>💡 Tip: Types are auto-inferred but can be adjusted. Mark as not required if the parameter is optional in your reports.</p>
            </div>
        </div>
    )
}
