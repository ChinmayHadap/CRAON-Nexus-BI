IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'rpt')
    EXEC('CREATE SCHEMA rpt');
GO

IF OBJECT_ID('rpt.sp_sales_register') IS NOT NULL
    DROP PROCEDURE rpt.sp_sales_register;
GO

CREATE PROCEDURE rpt.sp_sales_register
  @CompanyCode NVARCHAR(20),
  @FromDate    DATE,
  @ToDate      DATE,
  @BPCode      NVARCHAR(50) = NULL,
  @Page        INT = 1,
  @PageSize    INT = 100
AS
BEGIN
  SET NOCOUNT ON;

  -- Demo dataset: use live OINV/INV1 if present; otherwise return synthetic rows.
  IF OBJECT_ID('dbo.OINV') IS NOT NULL AND OBJECT_ID('dbo.INV1') IS NOT NULL
  BEGIN
      ;WITH Base AS (
          SELECT
              CAST(OINV.DocDate AS date)     AS PostingDate,
              OINV.DocNum                    AS DocNum,
              OINV.CardCode                  AS BPCode,
              OINV.CardName                  AS BPName,
              SUM(INV1.LineTotal)            AS NetAmount,
              SUM(ISNULL(INV1.VatSum,0))     AS TaxAmount,
              SUM(ISNULL(INV1.LineTotal,0) + ISNULL(INV1.VatSum,0)) AS GrossAmount
          FROM OINV
          INNER JOIN INV1 ON INV1.DocEntry = OINV.DocEntry
          WHERE OINV.DocDate BETWEEN @FromDate AND @ToDate
            AND (@BPCode IS NULL OR OINV.CardCode = @BPCode)
          GROUP BY OINV.DocDate, OINV.DocNum, OINV.CardCode, OINV.CardName
      )
      SELECT *
      FROM Base
      ORDER BY PostingDate, DocNum
      OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
      RETURN;
  END;

  -- Synthetic fallback (works on any MSSQL without SAP tables)
  WITH D AS (
      SELECT TOP (365)
          CAST(DATEADD(DAY, ROW_NUMBER() OVER (ORDER BY (SELECT 1))-1, @FromDate) AS date) AS d
      FROM sys.all_objects
  ),
  S AS (
      SELECT
          d AS PostingDate,
          100000 + ROW_NUMBER() OVER (ORDER BY d) AS DocNum,
          @CompanyCode + '-' + RIGHT('000' + CAST(ABS(CHECKSUM(NEWID())) % 10 AS VARCHAR(3)), 3) AS BPCode,
          'Demo BP ' + CAST(ABS(CHECKSUM(NEWID())) % 10 AS VARCHAR(10)) AS BPName,
          CAST(ABS(CHECKSUM(NEWID())) % 10000 / 1.0 AS DECIMAL(18,2)) AS NetAmount,
          CAST(ABS(CHECKSUM(NEWID())) % 1800 / 1.0 AS DECIMAL(18,2))  AS TaxAmount
      FROM D
      WHERE d BETWEEN @FromDate AND @ToDate
  )
  SELECT
      PostingDate,
      DocNum,
      BPCode,
      BPName,
      NetAmount,
      TaxAmount,
      CAST(NetAmount + TaxAmount AS DECIMAL(18,2)) AS GrossAmount
  FROM S
  WHERE (@BPCode IS NULL OR BPCode = @BPCode)
  ORDER BY PostingDate, DocNum
  OFFSET (@Page-1)*@PageSize ROWS FETCH NEXT @PageSize ROWS ONLY;
END
GO
