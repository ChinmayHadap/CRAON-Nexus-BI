-- Create a test stored procedure that returns sample data
USE MIL_Live
GO

-- Drop if exists
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[usp_GetAPInvoiceBatchCost]') AND type in (N'P', N'PC'))
DROP PROCEDURE [dbo].[usp_GetAPInvoiceBatchCost]
GO

-- Create the stored procedure
CREATE PROCEDURE [dbo].[usp_GetAPInvoiceBatchCost]
    @FromDate DATE,
    @ToDate DATE
AS
BEGIN
    SET NOCOUNT ON;
    
    -- Return sample test data
    SELECT 
        'BATCH001' AS BatchNo,
        '2025-12-15' AS BatchDate,
        'Vendor A' AS VendorName,
        150000.00 AS TotalAmount,
        12.50 AS TaxAmount,
        162500.00 AS GrandTotal,
        'Approved' AS Status
    UNION ALL
    SELECT 
        'BATCH002' AS BatchNo,
        '2025-12-20' AS BatchDate,
        'Vendor B' AS VendorName,
        250000.00 AS TotalAmount,
        20.00 AS TaxAmount,
        270000.00 AS GrandTotal,
        'Pending' AS Status
    UNION ALL
    SELECT 
        'BATCH003' AS BatchNo,
        '2026-01-05' AS BatchDate,
        'Vendor C' AS VendorName,
        89000.00 AS TotalAmount,
        7.50 AS TaxAmount,
        96500.00 AS GrandTotal,
        'Approved' AS Status
    WHERE 
        CAST(BatchDate AS DATE) BETWEEN @FromDate AND @ToDate
END
GO

-- Test execution
EXEC usp_GetAPInvoiceBatchCost '2025-12-01', '2026-01-31'
GO
