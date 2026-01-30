import React from 'react';
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from './NotificationBell.jsx';
import DataSourceSwitcher from './DataSourceSwitcher.jsx';

const Header = () => {
    const { isAuthenticated, user, logout } = useAuth();

    if (!isAuthenticated) return null;

    return (
        <nav className="topnav" style={{ display: 'flex', alignItems: 'center', padding: '0.5rem 1rem', background: '#fff', borderBottom: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <NavLink to="/reports" style={{ textDecoration: 'none', color: '#374151', fontWeight: 500 }}>Reports</NavLink>
                <NavLink to="/dashboards" style={{ textDecoration: 'none', color: '#374151', fontWeight: 500 }}>Dashboards</NavLink>
                <NavLink to="/reports/create" style={{ textDecoration: 'none', color: '#3b82f6', fontWeight: 500 }}>✨ New Report</NavLink>
                <NavLink to="/datasets/sql/create" style={{ textDecoration: 'none', color: '#3b82f6', fontWeight: 500 }}>📝 New SQL Dataset</NavLink>
                {user?.role === 'Admin' && (
                    <NavLink to="/users" style={{ textDecoration: 'none', color: '#374151', fontWeight: 500 }}>👥 Users</NavLink>
                )}
            </div>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                <DataSourceSwitcher />
                <NotificationBell />
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.9rem', color: '#4b5563' }}>👤 {user?.username} ({user?.role})</span>
                    <button onClick={logout} style={{ padding: '0.4rem 0.8rem', cursor: 'pointer', background: '#f3f4f6', border: 'none', borderRadius: '4px', fontSize: '0.9rem', color: '#374151' }}>
                        Logout
                    </button>
                </div>
            </div>
        </nav>
    );
};

export default Header;
