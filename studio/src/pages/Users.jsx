import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import UserFormModal from '../components/UserFormModal'
import DeleteUserModal from '../components/DeleteUserModal'
import './Users.css'

export default function Users() {
    const { token, user } = useAuth()
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [roleFilter, setRoleFilter] = useState('All')
    const [showCreateModal, setShowCreateModal] = useState(false)
    const [editingUser, setEditingUser] = useState(null)
    const [deletingUser, setDeletingUser] = useState(null)

    useEffect(() => {
        fetchUsers()
    }, [])

    async function fetchUsers() {
        try {
            const response = await fetch('http://localhost:4000/api/users', {
                headers: { 'Authorization': `Bearer ${token}` }
            })

            if (response.ok) {
                const data = await response.json()
                setUsers(data.data || data)
            }
        } catch (error) {
            console.error('Failed to fetch users:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredUsers = users.filter(u => {
        const matchesSearch = u.username.toLowerCase().includes(search.toLowerCase()) ||
            u.email.toLowerCase().includes(search.toLowerCase())
        const matchesRole = roleFilter === 'All' || u.role === roleFilter
        return matchesSearch && matchesRole
    })

    async function handleCreateUser(formData) {
        try {
            const response = await fetch('http://localhost:4000/api/auth/register', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            if (response.ok) {
                fetchUsers()
                return { success: true }
            } else {
                const error = await response.json()
                return { success: false, error: error.error }
            }
        } catch (error) {
            return { success: false, error: 'Failed to create user' }
        }
    }

    async function handleUpdateUser(formData) {
        try {
            const response = await fetch(`http://localhost:4000/api/users/${editingUser.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            })

            if (response.ok) {
                fetchUsers()
                setEditingUser(null)
                return { success: true }
            } else {
                const error = await response.json()
                return { success: false, error: error.error }
            }
        } catch (error) {
            return { success: false, error: 'Failed to update user' }
        }
    }

    async function handleDeleteUser() {
        try {
            const response = await fetch(`http://localhost:4000/api/users/${deletingUser.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            })

            if (response.ok) {
                fetchUsers()
                setDeletingUser(null)
            } else {
                const error = await response.json()
                alert(error.error)
            }
        } catch (error) {
            alert('Failed to delete user')
        }
    }

    async function toggleActive(userId, currentStatus) {
        try {
            await fetch(`http://localhost:4000/api/users/${userId}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ is_active: !currentStatus })
            })
            fetchUsers()
        } catch (error) {
            console.error('Failed to toggle status:', error)
        }
    }

    if (loading) {
        return <div className="loading">Loading users...</div>
    }

    return (
        <div className="users-page">
            <div className="users-header">
                <h1>👥 User Management</h1>
                <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
                    + New User
                </button>
            </div>

            <div className="users-filters">
                <input
                    type="text"
                    placeholder="🔍 Search users..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="search-input"
                />
                <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="role-filter">
                    <option value="All">All Roles</option>
                    <option value="Admin">Admin</option>
                    <option value="Developer">Developer</option>
                    <option value="Finance">Finance</option>
                    <option value="Viewer">Viewer</option>
                </select>
            </div>

            <div className="users-table">
                <div className="table-header">
                    <div>Username</div>
                    <div>Email</div>
                    <div>Role</div>
                    <div>Status</div>
                    <div>Actions</div>
                </div>
                {filteredUsers.map(u => (
                    <div key={u.id} className="user-row">
                        <div className="user-username">{u.username}</div>
                        <div className="user-email">{u.email}</div>
                        <div className="user-role">{u.role}</div>
                        <div>
                            <span className={`status-badge ${u.is_active ? 'status-active' : 'status-inactive'}`}>
                                {u.is_active ? 'Active' : 'Inactive'}
                            </span>
                        </div>
                        <div className="user-actions">
                            <button onClick={() => setEditingUser(u)} className="btn-edit">Edit</button>
                            <button onClick={() => toggleActive(u.id, u.is_active)} className="btn-toggle">
                                {u.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button onClick={() => setDeletingUser(u)} className="btn-delete">Delete</button>
                        </div>
                    </div>
                ))}
            </div>

            {showCreateModal && (
                <UserFormModal
                    open={showCreateModal}
                    onClose={() => setShowCreateModal(false)}
                    onSubmit={handleCreateUser}
                />
            )}

            {editingUser && (
                <UserFormModal
                    open={!!editingUser}
                    onClose={() => setEditingUser(null)}
                    onSubmit={handleUpdateUser}
                    user={editingUser}
                />
            )}

            {deletingUser && (
                <DeleteUserModal
                    open={!!deletingUser}
                    onClose={() => setDeletingUser(null)}
                    onConfirm={handleDeleteUser}
                    username={deletingUser.username}
                />
            )}
        </div>
    )
}
