-- =============================================
-- Favorites & Recent Views Migration
-- Creates tables for user activity tracking
-- =============================================

-- Report favorites table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'report_favorites')
BEGIN
    CREATE TABLE report_favorites (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        report_id INT NOT NULL,
        created_at DATETIME NOT NULL DEFAULT GETDATE(),
        
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        
        -- Prevent duplicate favorites
        CONSTRAINT uq_user_report_favorite UNIQUE (user_id, report_id),
        
        INDEX idx_user_favorites (user_id, created_at DESC),
        INDEX idx_report_favorites (report_id)
    );
    
    PRINT 'Created table: report_favorites';
END
ELSE
    PRINT 'Table report_favorites already exists';

-- Recent report views table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'report_views')
BEGIN
    CREATE TABLE report_views (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        report_id INT NOT NULL,
        viewed_at DATETIME NOT NULL DEFAULT GETDATE(),
        
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (report_id) REFERENCES reports(id) ON DELETE CASCADE,
        
        INDEX idx_user_recent_views (user_id, viewed_at DESC),
        INDEX idx_report_views (report_id, viewed_at DESC)
    );
    
    PRINT 'Created table: report_views';
END
ELSE
    PRINT 'Table report_views already exists';

-- View for popular reports (most viewed in last 30 days)
IF NOT EXISTS (SELECT * FROM sys.views WHERE name = 'vw_popular_reports')
BEGIN
    EXEC('
    CREATE VIEW vw_popular_reports AS
    SELECT 
        sr.id,
        sr.name,
        sr.description,
        COUNT(DISTINCT rv.user_id) as unique_viewers,
        COUNT(rv.id) as total_views,
        MAX(rv.viewed_at) as last_viewed
    FROM reports sr
    INNER JOIN report_views rv ON sr.id = rv.report_id
    WHERE rv.viewed_at >= DATEADD(day, -30, GETDATE())
    GROUP BY sr.id, sr.name, sr.description
    ');
    
    PRINT 'Created view: vw_popular_reports';
END
ELSE
    PRINT 'View vw_popular_reports already exists';

-- View for favorited reports with counts
IF NOT EXISTS (SELECT * FROM sys.views WHERE name = 'vw_favorited_reports')
BEGIN
    EXEC('
    CREATE VIEW vw_favorited_reports AS
    SELECT 
        sr.id,
        sr.name,
        sr.description,
        COUNT(rf.id) as favorite_count,
        MAX(rf.created_at) as last_favorited
    FROM reports sr
    INNER JOIN report_favorites rf ON sr.id = rf.report_id
    GROUP BY sr.id, sr.name, sr.description
    ');
    
    PRINT 'Created view: vw_favorited_reports';
END
ELSE
    PRINT 'View vw_favorited_reports already exists';


-- Stored procedure to record a report view
IF NOT EXISTS (SELECT * FROM sys.objects WHERE name = 'sp_record_report_view' AND type = 'P')
BEGIN
    EXEC('
    CREATE PROCEDURE sp_record_report_view
        @user_id INT,
        @report_id INT
    AS
    BEGIN
        -- Record the view
        INSERT INTO report_views (user_id, report_id, viewed_at)
        VALUES (@user_id, @report_id, GETDATE());
        
        -- Cleanup old views (keep last 100 per user)
        WITH RankedViews AS (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY viewed_at DESC) as rn
            FROM report_views
            WHERE user_id = @user_id
        )
        DELETE FROM report_views
        WHERE id IN (SELECT id FROM RankedViews WHERE rn > 100);
        
        SELECT 1 as success;
    END
    ');
    
    PRINT 'Created stored procedure: sp_record_report_view';
END
ELSE
    PRINT 'Stored procedure sp_record_report_view already exists';

PRINT 'Favorites & Recent Views migration completed successfully';
GO
