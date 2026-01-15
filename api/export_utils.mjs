import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

/**
 * Export report data to CSV format
 */
export function exportToCSV(rows) {
    if (!rows || rows.length === 0) {
        return 'No data available';
    }

    const headers = Object.keys(rows[0]);
    const csvRows = [];

    // Add header row
    csvRows.push(headers.join(','));

    // Add data rows
    for (const row of rows) {
        const values = headers.map(header => {
            const value = row[header];
            // Escape commas and quotes in values
            if (value === null || value === undefined) return '';
            const stringValue = String(value);
            if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
                return `"${stringValue.replace(/"/g, '""')}"`;
            }
            return stringValue;
        });
        csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
}

/**
 * Export report data to Excel format (XLSX)
 */
export async function exportToXLSX(rows) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Report Data');

    if (!rows || rows.length === 0) {
        worksheet.addRow(['No data available']);
        return workbook;
    }

    // Get headers from first row
    const headers = Object.keys(rows[0]);

    // Add header row with styling
    const headerRow = worksheet.addRow(headers);
    headerRow.font = { bold: true };
    headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
    };

    // Add data rows
    rows.forEach(row => {
        const values = headers.map(h => row[h]);
        worksheet.addRow(values);
    });

    // Auto-size columns
    worksheet.columns.forEach((column, index) => {
        let maxLength = headers[index]?.length || 10;
        rows.forEach(row => {
            const value = row[headers[index]];
            const length = value ? String(value).length : 0;
            if (length > maxLength) maxLength = length;
        });
        column.width = Math.min(maxLength + 2, 50);
    });

    return workbook;
}

/**
 * Export report data to PDF format
 */
export function exportToPDF(rows, doc = null) {
    const pdf = doc || new PDFDocument({ margin: 50 });

    if (!rows || rows.length === 0) {
        pdf.fontSize(12).text('No data available');
        return pdf;
    }

    const headers = Object.keys(rows[0]);
    const tableTop = 100;
    const colWidth = 500 / headers.length;

    // Title
    pdf.fontSize(16).text('Report Data', { align: 'center' });
    pdf.moveDown();

    // Headers
    let y = tableTop;
    pdf.fontSize(10).fillColor('black');
    headers.forEach((header, i) => {
        pdf.text(header, 50 + i * colWidth, y, { width: colWidth, continued: i < headers.length - 1 });
    });

    // Horizontal line after headers
    y += 20;
    pdf.moveTo(50, y).lineTo(550, y).stroke();
    y += 10;

    // Data rows
    pdf.fontSize(9);
    rows.forEach((row, rowIndex) => {
        if (y > 700) { // New page if needed
            pdf.addPage();
            y = 50;
        }

        headers.forEach((header, i) => {
            const value = row[header] !== null && row[header] !== undefined ? String(row[header]) : '';
            pdf.text(value, 50 + i * colWidth, y, { width: colWidth, continued: i < headers.length - 1 });
        });
        y += 20;
    });

    return pdf;
}
