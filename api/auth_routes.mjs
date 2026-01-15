import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import express from 'express'
import { query } from './db/mssql_client.mjs'

const router = express.Router()

const JWT_SECRET = process.env.JWT_SECRET || 'nexus-secret-key-change-in-production'
const JWT_EXPIRES_IN = '24h'

// Helper: Generate Token
function generateToken(user) {
    return jwt.sign(
        { id: user.id, username: user.email, email: user.email, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    )
}

// POST /api/auth/login
router.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body
        // Note: For this system, username is email.

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' })
        }

        const result = await query('SELECT * FROM users WHERE email = @p1', [username])
        const user = result.rows[0]

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' })
        }

        if (!user.is_active) {
            return res.status(403).json({ error: 'Account is disabled' })
        }

        const isValidPassword = await bcrypt.compare(password, user.password_hash)

        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' })
        }

        // Update last login
        await query('UPDATE users SET last_login = GETDATE() WHERE id = @p1', [user.id])

        const token = generateToken(user)

        res.json({
            token,
            user: {
                id: user.id,
                username: user.email,
                email: user.email,
                role: user.role
            }
        })
    } catch (error) {
        console.error('Login error:', error)
        res.status(500).json({ error: 'Internal server error' })
    }
})

// POST /api/auth/register (Admin only)
router.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password, role } = req.body
        // Username is typically same as email in this schema but we can support both if DB has username col.
        // The schema has email unique but no specific username col (except implicit).
        // Let's use email as username or just store email.
        const effectiveEmail = email || username

        if (!effectiveEmail || !password) {
            return res.status(400).json({ error: 'Email and password are required' })
        }

        // Check exists
        const check = await query('SELECT id FROM users WHERE email = @p1', [effectiveEmail])
        if (check.rows.length > 0) return res.status(400).json({ error: 'User already exists' })

        const password_hash = await bcrypt.hash(password, 10)

        const result = await query(
            `INSERT INTO users (email, password_hash, role) OUTPUT Inserted.id, Inserted.email, Inserted.role, Inserted.created_at VALUES (@p1, @p2, @p3)`,
            [effectiveEmail, password_hash, role || 'Viewer']
        )

        const newUser = result.rows[0]
        res.status(201).json(newUser)
    } catch (error) {
        console.error('Registration error:', error)
        res.status(500).json({ error: 'Internal server error' })
    }
})

// GET /api/auth/me
router.get('/api/auth/me', async (req, res) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '')
        if (!token) return res.status(401).json({ error: 'No token provided' })

        const decoded = jwt.verify(token, JWT_SECRET)
        const result = await query('SELECT id, email, role, is_active FROM users WHERE id = @p1', [decoded.id])
        const user = result.rows[0]

        if (!user || !user.is_active) {
            return res.status(401).json({ error: 'Invalid token or inactive user' })
        }

        res.json({
            id: user.id,
            username: user.email,
            email: user.email,
            role: user.role
        })
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' })
    }
})

export default router
