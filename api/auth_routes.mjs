import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import express from 'express'
import { query } from './db/mssql_client.mjs'
import { verifyToken, requireRole } from './auth_middleware.mjs'
import { createRateLimiter } from './rate_limiter.mjs'
import { logError } from './logger.mjs'
import { AppError } from './enhanced_error_handler.mjs'
import { logAudit, extractAuditContext } from '../../backend/services/audit_service.mjs';

const router = express.Router()

// SECURITY: JWT_SECRET must be set in environment variables
const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
    throw new Error(
        '❌ CRITICAL: JWT_SECRET environment variable is not set in auth_routes.mjs. ' +
        'This is required for secure authentication. ' +
        'Generate a strong secret: openssl rand -base64 32'
    )
}

const JWT_EXPIRES_IN = '24h'

// Rate limiter specifically for login attempts: 5 attempts per 15 minutes per IP
const loginRateLimiter = createRateLimiter(5, 15 * 60 * 1000)

// Constants for account lockout
const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_DURATION_MINUTES = 30

/**
 * Validates password complexity requirements
 * @param {string} password - Password to validate
 * @returns {{valid: boolean, errors: string[]}}
 */
function validatePasswordComplexity(password) {
    const errors = []

    if (!password || password.length < 8) {
        errors.push('Password must be at least 8 characters long')
    }

    if (!/[a-z]/.test(password)) {
        errors.push('Password must contain at least one lowercase letter')
    }

    if (!/[A-Z]/.test(password)) {
        errors.push('Password must contain at least one uppercase letter')
    }

    if (!/\d/.test(password)) {
        errors.push('Password must contain at least one number')
    }

    if (!/[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]/.test(password)) {
        errors.push('Password must contain at least one special character')
    }

    return {
        valid: errors.length === 0,
        errors
    }
}

/**
 * Records a failed login attempt and checks if account should be locked
 * @param {number} userId - User ID
 * @returns {Promise<{locked: boolean, attemptsRemaining: number}>}
 */
async function recordFailedLogin(userId) {
    try {
        // Get current failed attempts
        const result = await query(
            'SELECT failed_login_attempts, locked_until FROM users WHERE id = @p1',
            [userId]
        )

        if (!result.rows || result.rows.length === 0) {
            return { locked: false, attemptsRemaining: MAX_FAILED_ATTEMPTS }
        }

        const user = result.rows[0]
        const currentAttempts = user.failed_login_attempts || 0
        const newAttempts = currentAttempts + 1

        if (newAttempts >= MAX_FAILED_ATTEMPTS) {
            // Lock the account
            const lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000)
            await query(
                'UPDATE users SET failed_login_attempts = @p1, locked_until = @p2 WHERE id = @p3',
                [newAttempts, lockoutUntil, userId]
            )
            return { locked: true, attemptsRemaining: 0 }
        } else {
            // Increment failed attempts
            await query(
                'UPDATE users SET failed_login_attempts = @p1 WHERE id = @p2',
                [newAttempts, userId]
            )
            return { locked: false, attemptsRemaining: MAX_FAILED_ATTEMPTS - newAttempts }
        }
    } catch (error) {
        logError(error, { email }, 'Error recording failed login')
        return { locked: false, attemptsRemaining: MAX_FAILED_ATTEMPTS }
    }
}

/**
 * Checks if account is currently locked
 * @param {Object} user - User object with locked_until field
 * @returns {boolean}
 */
function isAccountLocked(user) {
    if (!user.locked_until) return false

    const now = new Date()
    const lockedUntil = new Date(user.locked_until)

    return now < lockedUntil
}

/**
 * Resets failed login attempts on successful login
 * @param {number} userId - User ID
 */
async function resetFailedAttempts(userId) {
    try {
        await query(
            'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = @p1',
            [userId]
        )
    } catch (error) {
        logError(error, { email }, 'Error resetting failed attempts')
    }
}

// Helper: Generate Token
function generateToken(user) {
    return jwt.sign(
        { id: user.id, username: user.email, email: user.email, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    )
}

// POST /api/auth/login
// SECURITY: Rate limited to 5 attempts per 15 minutes
router.post('/api/auth/login', loginRateLimiter, async (req, res, next) => {
    try {
        const { username, password } = req.body
        // Note: For this system, username is email.

        if (!username || !password) {
            throw new AppError('VALIDATION_ERROR', 'Username and password are required');
        }

        const result = await query('SELECT * FROM users WHERE email = @p1', [username])
        const user = result.rows[0]

        if (!user) {
            throw new AppError('UNAUTHORIZED', 'Invalid credentials');
        }

        if (!user.is_active) {
            throw new AppError('FORBIDDEN', 'Account is disabled');
        }

        // SECURITY: Check if account is locked due to failed login attempts
        if (isAccountLocked(user)) {
            const lockedUntil = new Date(user.locked_until)
            const minutesRemaining = Math.ceil((lockedUntil - new Date()) / (60 * 1000))
            throw new AppError('ACCOUNT_LOCKED', `Account is locked due to multiple failed login attempts. Try again in ${minutesRemaining} minutes.`, {
                lockedUntil: lockedUntil.toISOString(),
                minutesRemaining
            });
        }

        const isValidPassword = await bcrypt.compare(password, user.password_hash)

        if (!isValidPassword) {
            // SECURITY: Record failed login attempt
            const lockoutStatus = await recordFailedLogin(user.id)

            if (lockoutStatus.locked) {
                throw new AppError('ACCOUNT_LOCKED', `Account has been locked for ${LOCKOUT_DURATION_MINUTES} minutes due to multiple failed login attempts.`);
            } else {
                throw new AppError('UNAUTHORIZED', 'Invalid credentials', {
                    attemptsRemaining: lockoutStatus.attemptsRemaining
                });
            }
        }

        // SECURITY: Reset failed attempts on successful login
        await resetFailedAttempts(user.id)

        // Update last login
        await query('UPDATE users SET last_login = GETDATE() WHERE id = @p1', [user.id])

        // Audit: Log successful login
        await logAudit({
            eventType: 'LOGIN',
            entityType: 'user',
            entityId: user.id,
            description: `User logged in: ${user.email}`
        }, extractAuditContext(req));

        const token = generateToken(user)

        res.sendSuccess({
            token,
            user: {
                id: user.id,
                username: user.email,
                email: user.email,
                role: user.role
            }
        }, { message: 'Login successful' });
    } catch (error) {
        logError(error, { email: req.body.username }, 'Login error')
        next(error);
    }
})

// POST /api/auth/register (Admin only)
router.post('/api/auth/register', verifyToken, requireRole(['Admin']), async (req, res, next) => {
    try {
        const { username, email, password, role } = req.body
        // Username is typically same as email in this schema but we can support both if DB has username col.
        // The schema has email unique but no specific username col (except implicit).
        // Let's use email as username or just store email.
        const effectiveEmail = email || username

        if (!effectiveEmail || !password) {
            throw new AppError('VALIDATION_ERROR', 'Email and password are required');
        }

        // SECURITY: Validate password complexity
        const passwordValidation = validatePasswordComplexity(password)
        if (!passwordValidation.valid) {
            throw new AppError('VALIDATION_ERROR', 'Password does not meet complexity requirements', {
                details: passwordValidation.errors
            });
        }

        // Check exists
        const check = await query('SELECT id FROM users WHERE email = @p1', [effectiveEmail])
        if (check.rows.length > 0) {
            throw new AppError('DUPLICATE_ERROR', 'User already exists');
        }

        const password_hash = await bcrypt.hash(password, 10)

        const result = await query(
            `INSERT INTO users (email, password_hash, role) OUTPUT Inserted.id, Inserted.email, Inserted.role, Inserted.created_at VALUES (@p1, @p2, @p3)`,
            [effectiveEmail, password_hash, role || 'Viewer']
        )

        const newUser = result.rows[0]

        // Audit: Log user registration
        await logAudit({
            eventType: 'CREATE',
            entityType: 'user',
            entityId: newUser.id,
            description: `User registered: ${newUser.email}`,
            changes: { after: { id: newUser.id, email: newUser.email, role: newUser.role } }
        }, extractAuditContext(req));

        res.sendCreated(newUser, 'User registered successfully');
    } catch (error) {
        logError(error, { email: req.body.email || req.body.username }, 'Registration error')
        next(error);
    }
})

// GET /api/auth/me
router.get('/api/auth/me', async (req, res, next) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '')
        if (!token) {
            throw new AppError('UNAUTHORIZED', 'No token provided');
        }

        const decoded = jwt.verify(token, JWT_SECRET)
        const result = await query('SELECT id, email, role, is_active FROM users WHERE id = @p1', [decoded.id])
        const user = result.rows[0]

        if (!user || !user.is_active) {
            throw new AppError('INVALID_TOKEN', 'Invalid token or inactive user');
        }

        res.sendSuccess({
            id: user.id,
            username: user.email,
            email: user.email,
            role: user.role
        });
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            next(new AppError('INVALID_TOKEN'));
        } else {
            next(error);
        }
    }
})


export default router
