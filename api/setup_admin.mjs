import bcrypt from 'bcryptjs'
import { writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

async function setupAdmin() {
    const USERS_FILE = join(__dirname, '../db/users.json')

    const password_hash = await bcrypt.hash('admin123', 10)

    const adminUser = {
        id: 1,
        username: 'admin',
        email: 'admin@localhost',
        password_hash,
        role: 'Admin',
        created_at: new Date().toISOString(),
        last_login: null,
        is_active: true
    }

    writeFileSync(USERS_FILE, JSON.stringify([adminUser], null, 2))

    console.log('✅ Admin user created successfully!')
    console.log('Username: admin')
    console.log('Password: admin123')
    console.log('\n⚠️  Please change the password after first login!')
}

setupAdmin().catch(console.error)
