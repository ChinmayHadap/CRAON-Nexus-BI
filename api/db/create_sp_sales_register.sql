-- Sample sp_sales_register stored procedure for testing
-- Run this in SQL Server Management Studio or via sqlcmd

USE [CraonNexus]  -- Change to your database name if different
GO

-- Drop if exists
IF EXISTS (SELECT * FROM sys.procedures WHERE name = 'sp_sales_register')
    DROP PROCEDURE sp_sales_register
GO

-- Create the stored procedure
CREATE PROCEDURE sp_sales_register
    @FromDate DATE = NULL,
    @ToDate DATE = NULL,
    @Branch VARCHAR(50) = NULL,
    @GSTIN VARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- If no dates provided, use last 30 days
    IF @FromDate IS NULL SET @FromDate = DATEADD(DAY, -30, GETDATE())
    IF @ToDate IS NULL SET @ToDate = GETDATE()

    -- Sample sales data with multiple rows
    SELECT 
        InvoiceNo,
        InvoiceDate,
        CustomerName,
        Branch,
        GSTIN,
        TaxableAmount,
        CGSTRate,
        CGSTAmount,
        SGSTRate,
        SGSTAmount,
        IGSTRate,
        IGSTAmount,
        TotalAmount
    FROM (VALUES
        ('INV-2025-001', '2025-12-15', 'ABC Trading Co', 'PUNE', '27ABCDE1234F1Z5', 10000.00, 9.00, 900.00, 9.00, 900.00, 0.00, 0.00, 11800.00),
        ('INV-2025-002', '2025-12-18', 'XYZ Industries', 'MUMBAI', '27PQRST5678G2Y6', 25000.00, 9.00, 2250.00, 9.00, 2250.00, 0.00, 0.00, 29500.00),
        ('INV-2025-003', '2025-12-20', 'Global Exports', 'PUNE', '27MNOPQ9012H3X7', 50000.00, 0.00, 0.00, 0.00, 0.00, 18.00, 9000.00, 59000.00),
        ('INV-2025-004', '2025-12-22', 'Tech Solutions', 'NAGPUR', '27RSTUV3456J4W8', 15000.00, 9.00, 1350.00, 9.00, 1350.00, 0.00, 0.00, 17700.00),
        ('INV-2025-005', '2025-12-25', 'Local Mart', 'PUNE', '27WXYZ07890K5V9', 8000.00, 6.00, 480.00, 6.00, 480.00, 0.00, 0.00, 8960.00),
        ('INV-2025-006', '2025-12-28', 'Metro Traders', 'MUMBAI', '27DEFGH1234L6U0', 35000.00, 9.00, 3150.00, 9.00, 3150.00, 0.00, 0.00, 41300.00),
        ('INV-2026-001', '2026-01-02', 'Fresh Foods', 'PUNE', '27IJKLM5678M7T1', 12000.00, 2.50, 300.00, 2.50, 300.00, 0.00, 0.00, 12600.00),
        ('INV-2026-002', '2026-01-05', 'Auto Parts Inc', 'NAGPUR', '27NOPQR9012N8S2', 45000.00, 14.00, 6300.00, 14.00, 6300.00, 0.00, 0.00, 57600.00),
        ('INV-2026-003', '2026-01-08', 'Office Supplies', 'MUMBAI', '27STUVW3456P9R3', 6000.00, 9.00, 540.00, 9.00, 540.00, 0.00, 0.00, 7080.00),
        ('INV-2026-004', '2026-01-10', 'Hardware Store', 'PUNE', '27XYZAB7890Q0P4', 28000.00, 14.00, 3920.00, 14.00, 3920.00, 0.00, 0.00, 35840.00),
        ('INV-2026-005', '2026-01-12', 'Retail Chain', 'MUMBAI', '27CDEFG1234R1N5', 18000.00, 6.00, 1080.00, 6.00, 1080.00, 0.00, 0.00, 20160.00)
    ) AS SalesData(InvoiceNo, InvoiceDate, CustomerName, Branch, GSTIN, TaxableAmount, CGSTRate, CGSTAmount, SGSTRate, SGSTAmount, IGSTRate, IGSTAmount, TotalAmount)
    WHERE 
        CAST(InvoiceDate AS DATE) >= @FromDate 
        AND CAST(InvoiceDate AS DATE) <= @ToDate
        AND (@Branch IS NULL OR Branch = @Branch)
        AND (@GSTIN IS NULL OR GSTIN = @GSTIN)
    ORDER BY InvoiceDate DESC
END
GO

-- Grant execute permission (adjust as needed)
-- GRANT EXECUTE ON sp_sales_register TO [YourAppUser]
-- GO

PRINT 'sp_sales_register created successfully!'
GO
