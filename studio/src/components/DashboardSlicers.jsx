export function DashboardSlicers({
    fromDate,
    toDate,
    branch,
    gstin,
    branches = [],
    onFromDateChange,
    onToDateChange,
    onBranchChange,
    onGstinChange,
    onRefreshAll
}) {
    return (
        <div className="dashboard-slicers bg-gray-50 p-4 rounded-lg mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        From Date
                    </label>
                    <input
                        type="date"
                        value={fromDate}
                        onChange={e => onFromDateChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        To Date
                    </label>
                    <input
                        type="date"
                        value={toDate}
                        onChange={e => onToDateChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Branch
                    </label>
                    <select
                        value={branch}
                        onChange={e => onBranchChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                        <option value="">All Branches</option>
                        {branches.map(b => (
                            <option key={b.code} value={b.code}>{b.code}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        GSTIN
                    </label>
                    <input
                        type="text"
                        value={gstin}
                        onChange={e => onGstinChange(e.target.value)}
                        placeholder="Enter GSTIN"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                </div>
            </div>

            <div className="mt-4 flex justify-end">
                <button
                    onClick={onRefreshAll}
                    className="bg-purple-600 text-white px-6 py-2 rounded-md hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 flex items-center gap-2 transition"
                >
                    <span>🔄</span>
                    <span>Refresh All Tiles</span>
                </button>
            </div>
        </div>
    )
}
