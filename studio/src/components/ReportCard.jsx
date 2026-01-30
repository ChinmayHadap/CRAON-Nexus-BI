import React from 'react';
import FavoriteButton from './FavoriteButton';

const ReportCard = ({ report, onRun, onPin, onDelete, onFavoriteToggle, isRunning }) => {
    return (
        <div className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition relative bg-white">
            <div className="absolute top-2 right-2">
                <FavoriteButton
                    reportId={report.id}
                    initialIsFavorite={report.is_favorite}
                    onToggle={onFavoriteToggle}
                />
            </div>

            <h4 className="font-semibold text-sm mb-2 pr-8">{report.name}</h4>
            <p className="text-xs text-gray-600 mb-2 truncate" title={report.proc}>
                {report.proc}
            </p>

            <div className="flex gap-2 mt-auto pt-2">
                <button
                    onClick={(e) => { e.stopPropagation(); onRun(report); }}
                    disabled={isRunning}
                    className={`flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm ${isRunning
                            ? 'bg-gray-400 cursor-not-allowed text-white'
                            : 'text-white bg-blue-600 hover:bg-blue-700'
                        }`}
                >
                    {isRunning ? 'Running...' : '▶️ Run'}
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onPin(report); }}
                    className="flex items-center gap-1 text-xs text-gray-700 bg-gray-100 hover:bg-gray-200 font-medium px-3 py-1.5 rounded transition-colors"
                >
                    📌 Pin
                </button>
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(report.id); }}
                    className="text-xs text-red-600 hover:text-red-800 font-medium px-2 py-1 bg-red-50 rounded hover:bg-red-100 transition-colors ml-auto"
                >
                    🗑️ Delete
                </button>
            </div>
        </div>
    );
};

export default ReportCard;
