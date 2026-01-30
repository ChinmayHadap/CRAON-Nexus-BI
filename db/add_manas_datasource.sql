-- Add MANAS_FY2021 data source
IF NOT EXISTS (SELECT * FROM nexus.DataSources WHERE SourceId = 'MANAS_FY2021')
BEGIN
    INSERT INTO nexus.DataSources (
        SourceId,
        DisplayName,
        Engine,
        Host,
        Port,
        DatabaseName,
        UserName,
        SecretRef,
        SchemaPrefix,
        OptionsJson,
        IsEnabled
    )
    VALUES (
        'MANAS_FY2021',
        'MANAS FY2021',
        'mssql',
        '192.168.0.4',
        1433,
        'MANAS_FY2021',
        'sa',
        'MANAS_FY2021_DB_PASSWORD',
        'dbo',
        '{"encrypt":false,"trustServerCertificate":true}',
        1
    )
END
GO

-- Display all data sources
SELECT SourceId, DisplayName, Engine, Host, DatabaseName, IsEnabled 
FROM nexus.DataSources
ORDER BY DisplayName
GO
