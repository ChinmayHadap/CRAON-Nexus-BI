-- Schema note: adjust schema to RPT if needed. In HANA, you may use RPT schema or store procedures in a container.
-- CREATE SCHEMA RPT;

DROP PROCEDURE "RPT::sp_sales_register";
-- Ignore error if it doesn't exist

CREATE PROCEDURE "RPT::sp_sales_register" (
    IN CompanyCode NVARCHAR(20),
    IN FromDate    DATE,
    IN ToDate      DATE,
    IN BPCode      NVARCHAR(50),
    IN Page        INT,
    IN PageSize    INT
)
LANGUAGE SQLSCRIPT
SQL SECURITY INVOKER
AS
BEGIN

    -- If A/R invoice tables exist (e.g., OINV/INV1 synonyms), use them; else generate a synthetic dataset.
    DECLARE hasOINV INTEGER;
    SELECT COUNT(*) INTO hasOINV FROM SYS.TABLES WHERE TABLE_NAME = 'OINV';

    IF :hasOINV > 0 THEN
        SELECT
            CAST(OINV."DocDate" AS DATE)  AS "PostingDate",
            OINV."DocNum"                 AS "DocNum",
            OINV."CardCode"               AS "BPCode",
            OINV."CardName"               AS "BPName",
            SUM(INV1."LineTotal")         AS "NetAmount",
            SUM(IFNULL(INV1."VatSum",0))  AS "TaxAmount",
            SUM(IFNULL(INV1."LineTotal",0) + IFNULL(INV1."VatSum",0)) AS "GrossAmount"
        FROM "OINV" OINV
        JOIN "INV1" INV1 ON INV1."DocEntry" = OINV."DocEntry"
        WHERE OINV."DocDate" BETWEEN :FromDate AND :ToDate
          AND (:BPCode IS NULL OR OINV."CardCode" = :BPCode)
        GROUP BY OINV."DocDate", OINV."DocNum", OINV."CardCode", OINV."CardName"
        ORDER BY "PostingDate", "DocNum"
        LIMIT :PageSize OFFSET (:Page-1)*:PageSize;
    ELSE
        -- Synthetic rows
        WITH DEMO AS (
            SELECT
                ADD_DAYS(:FromDate, SEQUENCE_GENERATE(0, 29)) AS "PostingDate",  -- 30 rows
                :CompanyCode AS "CompanyCode"
            FROM SYS.DUMMY
        )
        SELECT
            "PostingDate",
            100000 + ROW_NUMBER() OVER (ORDER BY "PostingDate")   AS "DocNum",
            :CompanyCode || '-' || RIGHT('000' || TO_NVARCHAR(ABS(HASH_UUID(UUID())) % 10), 3) AS "BPCode",
            'Demo BP ' || TO_NVARCHAR(ABS(HASH_UUID(UUID())) % 10) AS "BPName",
            TO_DECIMAL(ABS(HASH_UUID(UUID())) % 10000, 18, 2)      AS "NetAmount",
            TO_DECIMAL(ABS(HASH_UUID(UUID())) % 1800, 18, 2)       AS "TaxAmount",
            TO_DECIMAL(ABS(HASH_UUID(UUID())) % 10000, 18, 2) + TO_DECIMAL(ABS(HASH_UUID(UUID())) % 1800, 18, 2) AS "GrossAmount"
        FROM DEMO
        WHERE "PostingDate" BETWEEN :FromDate AND :ToDate
        ORDER BY "PostingDate", "DocNum"
        LIMIT :PageSize OFFSET (:Page-1)*:PageSize;
    END IF;

END;
