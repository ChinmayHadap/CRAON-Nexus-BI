-- =============================================
-- Notifications System Migration
-- Creates tables for user notifications
-- =============================================

-- Notifications table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'notifications')
BEGIN
    CREATE TABLE notifications (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL,
        type VARCHAR(50) NOT NULL, -- 'report_complete', 'export_ready', 'report_shared', etc.
        title VARCHAR(255) NOT NULL,
        message VARCHAR(1000),
        link VARCHAR(500), -- URL to navigate to when clicked
        read_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT GETDATE(),
        expires_at DATETIME NULL,
        
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_unread (user_id, read_at),
        INDEX idx_created (created_at DESC)
    );
    
    PRINT 'Created table: notifications';
END
ELSE
    PRINT 'Table notifications already exists';

-- Notification preferences table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'notification_preferences')
BEGIN
    CREATE TABLE notification_preferences (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL UNIQUE,
        email_notifications BIT NOT NULL DEFAULT 1,
        browser_notifications BIT NOT NULL DEFAULT 1,
        notify_report_complete BIT NOT NULL DEFAULT 1,
        notify_export_ready BIT NOT NULL DEFAULT 1,
        notify_report_shared BIT NOT NULL DEFAULT 1,
        notify_scheduled_failed BIT NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT GETDATE(),
        updated_at DATETIME NOT NULL DEFAULT GETDATE(),
        
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    
    PRINT 'Created table: notification_preferences';
    
    -- Create default preferences for existing users
    INSERT INTO notification_preferences (user_id)
    SELECT id FROM users 
    WHERE id NOT IN (SELECT user_id FROM notification_preferences);
    
    PRINT 'Added default notification preferences for existing users';
END
ELSE
    PRINT 'Table notification_preferences already exists';

-- Cleanup old notifications (keep last 90 days)
IF NOT EXISTS (SELECT * FROM sys.objects WHERE name = 'sp_cleanup_old_notifications' AND type = 'P')
BEGIN
    EXEC('
    CREATE PROCEDURE sp_cleanup_old_notifications
    AS
    BEGIN
        DELETE FROM notifications 
        WHERE created_at < DATEADD(day, -90, GETDATE())
        OR (expires_at IS NOT NULL AND expires_at < GETDATE());
        
        SELECT @@ROWCOUNT as deleted_count;
    END
    ');
    
    PRINT 'Created stored procedure: sp_cleanup_old_notifications';
END
ELSE
    PRINT 'Stored procedure sp_cleanup_old_notifications already exists';

PRINT 'Notifications migration completed successfully';
GO
