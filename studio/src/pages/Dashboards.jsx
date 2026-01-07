import React, { useEffect, useState } from "react";
import { pinnedReports } from "../storage";

export default function Dashboards() {
  const [pins, setPins] = useState([]);
  const [data, setData] = useState({});

  useEffect(() => {
    const p = pinnedReports();
    setPins(p);
    (async () => {
      const out = {};
      for (const r of p) {
        const resp = await fetch(`/api/reports/${r.proc}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-user-roles": "Finance,Branch:PUNE" },
          body: JSON.stringify(r.params)
        });
        const json = await resp.json();
        out[r.id] = json.rows || [];
      }
      setData(out);
    })();
  }, []);

  return (
    <section className="container">
      <h1 style={{fontSize:20,fontWeight:600}}>Dashboards</h1>
      {!pins.length && <div>No pinned reports yet. Go to Reports → Save Report → Pin to Dashboard.</div>}
      <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:16}}>
        {pins.map(r => (
          <div key={r.id} style={{border:"1px solid #eee", padding:12}}>
            <h3 style={{marginTop:0}}>{r.name}</h3>
            <div className="grid">
              <table>
                <thead>
                  <tr>{(data[r.id]?.[0]) && Object.keys(data[r.id][0]).map(c => <th key={c}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {(data[r.id] || []).slice(0,10).map((row,i)=> (
                    <tr key={i}>
                      {Object.keys(data[r.id][0] || {}).map(c => <td key={c}>{String(row[c])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}