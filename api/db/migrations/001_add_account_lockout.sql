-- Migration: Add Account Lockout Fields
-- Date: 2026-01-21
-- Purpose: Add columns for tracking failed login attempts and account lockout

-- Add failed_login_attempts column
IF NOT EXISTS (
    SELECT * FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.users')
    AND name = 'failed_login_attempts'
)
BEGIN
    ALTER TABLE users ADD failed_login_attempts INT DEFAULT 0 NOT NULL;
    PRINT 'Added failed_login_attempts column to users table';
END
ELSE
BEGIN
    PRINT 'Column failed_login_attempts already exists';
END

-- Add locked_until column
IF NOT EXISTS (
    SELECT * FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.users')
    AND name = 'locked_until'
)
BEGIN
    ALTER TABLE users ADD locked_until DATETIME NULL;
    PRINT 'Added locked_until column to users table';
END
ELSE
BEGIN
    PRINT 'Column locked_until already exists';
END

-- Reset existing users to have 0 failed attempts
UPDATE users
SET failed_login_attempts = 0
WHERE failed_login_attempts IS NULL;

PRINT 'Migration 001_add_account_lockout.sql completed successfully';
