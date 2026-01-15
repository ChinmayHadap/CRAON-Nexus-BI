/**
 * Number and Date Formatting Utilities
 * Provides consistent formatting across the application
 */

/**
 * Format number as Indian Rupee currency
 * @param {number} value - The numeric value to format
 * @returns {string} Formatted currency string (e.g., "₹25,00,000")
 */
export function formatCurrency(value) {
    if (value === null || value === undefined || isNaN(value)) return '₹0'

    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(value)
}

/**
 * Format number as percentage
 * @param {number} value - The numeric value (e.g., 15.5 for 15.5%)
 * @param {number} decimals - Number of decimal places (default: 1)
 * @returns {string} Formatted percentage (e.g., "15.5%")
 */
export function formatPercentage(value, decimals = 1) {
    if (value === null || value === undefined || isNaN(value)) return '0%'
    return `${Number(value).toFixed(decimals)}%`
}

/**
 * Format number with locale-aware thousands separators
 * @param {number} value - The numeric value
 * @returns {string} Formatted number (e.g., "25,00,000")
 */
export function formatNumber(value) {
    if (value === null || value === undefined || isNaN(value)) return '0'
    return new Intl.NumberFormat('en-IN').format(value)
}

/**
 * Format date string
 * @param {string|Date} dateValue - Date string or Date object
 * @param {string} format - Format type: 'short' (DD/MM/YYYY) or 'long' (DD Month YYYY)
 * @returns {string} Formatted date
 */
export function formatDate(dateValue, format = 'short') {
    if (!dateValue) return ''

    const date = typeof dateValue === 'string' ? new Date(dateValue) : dateValue

    if (isNaN(date.getTime())) return String(dateValue)

    if (format === 'short') {
        return date.toLocaleDateString('en-IN')
    } else if (format === 'long') {
        return date.toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })
    }

    return date.toLocaleDateString('en-IN')
}

/**
 * Auto-detect and format value based on column name
 * @param {string} columnName - The column name
 * @param {any} value - The value to format
 * @returns {string} Formatted value
 */
export function autoFormat(columnName, value) {
    const lower = columnName.toLowerCase()

    // Currency detection
    if (lower.includes('amount') || lower.includes('total') ||
        lower.includes('price') || lower.includes('value') ||
        lower.includes('sales') || lower.includes('revenue')) {
        return formatCurrency(value)
    }

    // Percentage detection
    if (lower.includes('percent') || lower.includes('rate') || lower.includes('%')) {
        return formatPercentage(value)
    }

    // Date detection
    if (lower.includes('date') || lower.includes('day')) {
        return formatDate(value)
    }

    // Number detection
    if (typeof value === 'number') {
        return formatNumber(value)
    }

    return String(value)
}

/**
 * Compact number format for KPI cards (e.g., 2.5M, 150K)
 * @param {number} value - The numeric value
 * @returns {string} Compact formatted number
 */
export function formatCompact(value) {
    if (value === null || value === undefined || isNaN(value)) return '0'

    if (value >= 10000000) { // 1 Crore
        return `₹${(value / 10000000).toFixed(2)}Cr`
    } else if (value >= 100000) { // 1 Lakh
        return `₹${(value / 100000).toFixed(2)}L`
    } else if (value >= 1000) { // 1 Thousand
        return `₹${(value / 1000).toFixed(1)}K`
    }

    return formatCurrency(value)
}
