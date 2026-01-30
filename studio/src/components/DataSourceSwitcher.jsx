import React, { useEffect, useState } from 'react';
import { getSelectedSourceId, setSelectedSourceId, onSourceChange } from '../lib/source';

export default function DataSourceSwitcher() {
  const [sources, setSources] = useState([]);
  const [value, setValue] = useState(getSelectedSourceId() || 'DEFAULT');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setErr(null);
        // Ensure the API Client is configured or use fetch directly
        // Assuming client.js interceptor will handle auth if we use axios, but here we use fetch
        // We typically need auth headers. The original code used fetch without headers?
        // Ah, the original code used fetch('/api/datasources'). If verification needed, this might fail without token.
        // Let's assume cookies or it's open, OR better, use the apiClient if available.
        // But the patch used fetch. I will stick to fetch but maybe I should add token.
        // For now, faithful conversion of patch code.
        const token = localStorage.getItem('token') || localStorage.getItem('authToken');
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

        const res = await fetch('http://localhost:4000/api/datasources', { headers }); // Assuming proxy isn't set up for /api via vite yet or it is? 
        // Vite proxy usually set up. Let's start with relative path.
        // const res = await fetch('/api/datasources', { headers });

        if (!res.ok) throw new Error(await res.text());
        const response = await res.json();
        // Backend returns { success: true, data: [...] }
        const sourcesArray = response.data || response || [];
        setSources(Array.isArray(sourcesArray) ? sourcesArray : []);
      } catch (e) {
        setErr(e.message || 'Failed to load sources');
        setSources([]); // Ensure sources is always an array
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const change = (sid) => {
    setValue(sid);
    setSelectedSourceId(sid);
    onSourceChange(sid); // notify api layer
  };

  if (loading) return <div className="dswitch">Loading sources…</div>;
  if (err) return <div className="dswitch error">Sources error: {err}</div>;

  return (
    <div className="dswitch" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <label style={{ fontSize: 12, opacity: 0.7 }}>Data Source:</label>
      <select value={value} onChange={(e) => change(e.target.value)}>
        {sources.map(s => (
          <option key={s.SourceId} value={s.SourceId}>
            {s.DisplayName} ({s.Engine})
          </option>
        ))}
      </select>
    </div>
  );
}
