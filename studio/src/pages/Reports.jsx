import React, { useEffect, useMemo, useState } from "react";
import { saveReport, listReports, setPinned } from "../storage";

function todayISO(d = new Date()) { return d.toISOString().slice(0,10); }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate()+n); return x; }
const defaultFrom = todayISO(addDays(new Date(), -30));
const defaultTo = todayISO(new Date());

export default function Reports() {
  const [datasets, setDatasets] = useState([]);
  const [proc, setProc] = useState("sp_sales_register");
  const [fromDate, setFrom] = useState(defaultFrom);
  const [toDate, setTo] = useState(defaultTo);
  const [gstin, setGSTIN] = useState("");
  const [branch, setBranch] = useState("PUNE");
  const [rows, setRows] = useState([]);
  const [chart, setChart] = useState("table");
  const [name, setName] = useState("My Report");
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetch("/api/datasets").then(r=>r.json()).then(setDatasets); }, []);

  const payload = useMemo(()=>{
    const p = { FromDate: fromDate, ToDate: toDate };
    if (gstin) p.GSTIN = gstin;
    if (branch) p.BranchCode = branch;
    return p;
  }, [fromDate,toDate,gstin,branch]);

  async function run() {
    setLoading(true);
    const resp = await fetch(`/api/reports/${proc}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-roles": "Finance,Branch:PUNE" },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    setRows(data.rows || []);
    setLoading(false);
  }

  function doSave() {
    const id = `${proc}-${Date.now()}`;
    saveReport({ id, name, proc, params: payload, chart });
    alert("Saved!");
  }
  function doPin() {
    const last = listReports().slice(-1)[0];
    if (!last) return alert("Save the report first.");
    setPinned(last.id, true);
    alert("Pinned to Dashboard.");
  }

  async function doExport(fmt) {
    const resp = await fetch(`/api/reports/${proc}/export?fmt=${fmt}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-roles": "Finance,Branch:PUNE" },
      body: JSON.stringify(payload)
    });
    const blob = await resp.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${proc}.${fmt}`;
    a.click();
  }

  return (
    <section className="container">
      <h1 style={{fontSize:20,fontWeight:600}}>Reports</h1>

      <div className="controls">
        <label>Dataset</label>
        <select value={proc} onChange={e=>setProc(e.target.value)}>
          {datasets.map(d => <option key={d.name} value={d.name}>{d.title}</option>)}
        </select>

        <label>From Date</label>
        <input type="date" value={fromDate} onChange={e=>setFrom(e.target.value)} />

        <label>To Date</label>
        <input type="date" value={toDate} onChange={e=>setTo(e.target.value)} />

        <label>GSTIN</label>
        <input value={gstin} onChange={e=>setGSTIN(e.target.value)} placeholder="27ABCDE1234F1Z5" />

        <label>Branch</label>
        <input value={branch} onChange={e=>setBranch(e.target.value)} placeholder="PUNE" />
      </div>

      <div className="toolbar">
        <button onClick={run}>{loading ? "Running…" : "Generate"}</button>
        <button onClick={()=>doExport("csv")}>Export CSV</button>
        <button onClick={()=>doExport("xlsx")}>Export XLSX</button>

        <select value={chart} onChange={e=>setChart(e.target.value)}>
          <option value="table">Table</option>
          <option value="line">Line (sp_sales_by_day)</option>
          <option value="bar">Bar (sp_sales_by_branch)</option>
        </select>

        <input style={{width:220}} value={name} onChange={e=>setName(e.target.value)} placeholder="Report name" />
        <button onClick={doSave}>Save Report</button>
        <button onClick={doPin}>Pin to Dashboard</button>
      </div>

      {chart === "table" && (
        <div className="grid">
          <table>
            <thead>
              <tr>{rows[0] && Object.keys(rows[0]).map(c => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r,i)=> (
                <tr key={i}>
                  {Object.keys(rows[0] || {}).map(c => <td key={c}>{String(r[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {chart !== "table" && <ChartView chart={chart} rows={rows} />}
    </section>
  );
}

import { Line, Bar } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend } from "chart.js";
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend);

function ChartView({ chart, rows }) {
  if (!rows.length) return <div style={{marginTop:8, color:"#777"}}>Run the report to see a chart.</div>;
  let labels = [];
  let values = [];
  if (chart === "line") {
    labels = rows.map(r => String(r.Day));
    values = rows.map(r => Number(r.Amount));
  } else {
    labels = rows.map(r => String(r.Branch));
    values = rows.map(r => Number(r.Amount));
  }
  const data = { labels, datasets: [{ label: chart === "line" ? "Sales by Day" : "Sales by Branch", data: values }] };
  return <div style={{maxWidth:900}}>{chart === "line" ? <Line data={data} /> : <Bar data={data} />}</div>;
}