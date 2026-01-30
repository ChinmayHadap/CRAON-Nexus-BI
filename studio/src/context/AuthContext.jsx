import React, { createContext, useState, useContext, useEffect } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [token, setToken] = useState(null)
    const [loading, setLoading] = useState(true)

    // Load token from localStorage on mount
    useEffect(() => {
        const storedToken = localStorage.getItem('auth_token')
        if (storedToken) {
            setToken(storedToken)
            // Verify token and load user
            fetchCurrentUser(storedToken)
        } else {
            setLoading(false)
        }
    }, [])

    async function fetchCurrentUser(authToken) {
        try {
            const response = await fetch('http://localhost:4000/api/auth/me', {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            })

            if (response.ok) {
                const responseData = await response.json()
                const userData = responseData.data || responseData
                setUser(userData.user || userData)
            } else {
                // Invalid token
                logout()
            }
        } catch (error) {
            console.error('Failed to fetch user:', error)
            logout()
        } finally {
            setLoading(false)
        }
    }

    async function login(username, password) {
        try {
            const response = await fetch('http://localhost:4000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            })

            if (!response.ok) {
                const error = await response.json()
                throw new Error(error.error || 'Login failed')
            }

            const data = await response.json()
            // API returns { success: true, data: { token, user } }
            // If data.data exists, use it. Otherwise assume payload is direct (legacy support)
            const payload = data.data || data

            if (!payload.token || !payload.user) {
                console.error('Invalid login response:', data)
                throw new Error('Invalid server response')
            }

            setToken(payload.token)
            setUser(payload.user)
            localStorage.setItem('auth_token', payload.token)
            return { success: true }
        } catch (error) {
            return { success: false, error: error.message }
        }
    }

    function logout() {
        setToken(null)
        setUser(null)
        localStorage.removeItem('auth_token')
    }

    function hasRole(role) {
        return user?.role === role
    }

    function hasAnyRole(roles) {
        return roles.includes(user?.role)
    }

    const value = {
        user,
        token,
        loading,
        isAuthenticated: !!user,
        login,
        logout,
        hasRole,
        hasAnyRole
    }

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
    const context = useContext(AuthContext)
    if (!context) {
        throw new Error('useAuth must be used within AuthProvider')
    }
    return context
}
