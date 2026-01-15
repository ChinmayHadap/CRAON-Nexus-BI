import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import './styles.css';

// Lazy loading components
const Reports = React.lazy(() => import("./pages/Reports.jsx"));
const Dashboards = React.lazy(() => import("./pages/Dashboards.jsx"));
const CreateDatasetSQL = React.lazy(() => import("./pages/CreateDatasetSQL.jsx"));
const ReportBuilderWizard = React.lazy(() => import("./pages/ReportBuilderWizard.jsx"));
const Users = React.lazy(() => import("./pages/Users.jsx"));
const Login = React.lazy(() => import("./pages/Login.jsx"));
const ScheduledReports = React.lazy(() => import("./pages/ScheduledReports.jsx"));

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function Nav() {
  const { isAuthenticated, user, logout } = useAuth();

  if (!isAuthenticated) return null;

  return (
    <nav className="topnav">
      <NavLink to="/reports">Reports</NavLink>
      <NavLink to="/dashboards">Dashboards</NavLink>
      <NavLink to="/reports/create">✨ New Report</NavLink>
      <NavLink to="/datasets/sql/create">📝 New SQL Dataset</NavLink>
      {user?.role === 'Admin' && (
        <NavLink to="/users">👥 Users</NavLink>
      )}
      <div style={{ marginLeft: 'auto', display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <span>👤 {user?.username} ({user?.role})</span>
        <button onClick={logout} style={{ padding: '0.5rem 1rem', cursor: 'pointer' }}>
          Logout
        </button>
      </div>
    </nav>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Nav />
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading component...</div>}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Navigate to="/reports" replace />} />
            <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/reports/create" element={<ProtectedRoute><ReportBuilderWizard /></ProtectedRoute>} />
            <Route path="/dashboards" element={<ProtectedRoute><Dashboards /></ProtectedRoute>} />
            <Route path="/datasets/sql/create" element={<ProtectedRoute><CreateDatasetSQL /></ProtectedRoute>} />
            <Route path="/users" element={<ProtectedRoute><Users /></ProtectedRoute>} />
            <Route path="/scheduled-reports" element={<ProtectedRoute><ScheduledReports /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

import ErrorBoundary from "./components/ErrorBoundary.jsx";

// ... (imports remain)

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);