import React from 'react'

export function ParameterForm({ parameters, values, onChange }) {
    if (!parameters || parameters.length === 0) return null

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {parameters.map(param => {
                const paramName = typeof param === 'string' ? param : param.name
                const paramType = (typeof param === 'object' && param.type) || 'string'

                // Determine input type
                let inputType = 'text'
                if (paramType === 'date' || paramName.toLowerCase().includes('date')) inputType = 'date'
                else if (paramType === 'number') inputType = 'number'

                return (
                    <div key={paramName}>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {paramName.replace(/^@/, '')}
                        </label>
                        <input
                            type={inputType}
                            value={values[paramName] || ''}
                            onChange={(e) => onChange(paramName, e.target.value)}
                            placeholder={`Enter ${paramName}`}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                    </div>
                )
            })}
        </div>
    )
}
