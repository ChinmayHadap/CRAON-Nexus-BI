import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import Reports from "./pages/Reports.jsx";
import Dashboards from "./pages/Dashboards.jsx";
import CreateDatasetSQL from "./pages/CreateDatasetSQL.jsx";
import './styles.css';

function Nav() {
  return (
    <nav className="topnav">
      <NavLink to="/reports">Reports</NavLink>
      <NavLink to="/dashboards">Dashboards</NavLink>
      <NavLink to="/datasets/sql/create">📝 New SQL Dataset</NavLink>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Nav />
      <Routes>
        <Route path="/" element={<Reports />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/dashboards" element={<Dashboards />} />
        <Route path="/datasets/sql/create" element={<CreateDatasetSQL />} />
      </Routes>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);