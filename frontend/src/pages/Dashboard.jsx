import { useEffect, useState } from "react";
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale,
         LineElement, PointElement, Tooltip, Legend, Filler } from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale,
  LineElement, PointElement, Tooltip, Legend, Filler);

const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

export default function Dashboard() {
  const toast = useToast();
  const [data, setData]     = useState(null);
  const [txs, setTxs]       = useState([]);

  useEffect(() => {
    api.dashboard().then(setData).catch(e => toast(e.message, "error"));
    api.transactions().then(r => setTxs(r.transactions || [])).catch(() => {});
  }, []);

  if (!data) return <div className="muted">Loading dashboard…</div>;

  const totalAed = +data.kpis.tx_value || 0;
  const txCount  = +data.kpis.tx_count || 0;
  const pending  = +data.kpis.pending  || 0;
  const success  = +data.kpis.success  || 0;

  // Build 7-day trend matrix
  const trendMatrix = { TT: Array(7).fill(0), Bill: Array(7).fill(0), FX: Array(7).fill(0), WPS: Array(7).fill(0), BulkTT: Array(7).fill(0) };
  const today = new Date();
  data.trend.forEach(r => {
    const d = new Date(r.day);
    const idx = 6 - Math.floor((today - d) / 86400000);
    if (idx >= 0 && idx < 7 && trendMatrix[r.tx_type]) trendMatrix[r.tx_type][idx] += +r.n;
  });

  const trendData = {
    labels: DAYS,
    datasets: [
      { label:"TT",    data: trendMatrix.TT,    backgroundColor:"#14B8B8" },
      { label:"Bill",  data: trendMatrix.Bill,  backgroundColor:"#2563EB" },
      { label:"FX",    data: trendMatrix.FX,    backgroundColor:"#F59E0B" },
      { label:"WPS",   data: trendMatrix.WPS,   backgroundColor:"#7C3AED" },
      { label:"Bulk",  data: trendMatrix.BulkTT,backgroundColor:"#10B981" }
    ]
  };

  const corridorData = {
    labels: data.corridor.map(c => c.country || "—"),
    datasets: [{ data: data.corridor.map(c => +c.n),
      backgroundColor: ["#14B8B8","#2563EB","#F59E0B","#7C3AED","#10B981","#DC2626","#64748B"] }]
  };

  // mock 12-wk value trend (from today's total)
  const valueData = {
    labels: Array.from({length:12}, (_,i) => "W-"+(12-i)),
    datasets: [{
      label:"AED (mn)", data: [4.2,4.6,5.1,4.8,5.4,5.9,6.2,5.8,6.5,7.1,6.9, +(totalAed/1e6).toFixed(1) || 7.6],
      borderColor:"#14B8B8", backgroundColor:"rgba(20,184,184,.15)",
      fill:true, tension:.35, borderWidth:2, pointRadius:3
    }]
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Dashboard &amp; Real-Time Reports</h2>
          <p className="page-sub">Snapshot of today's activity across all corporate transaction channels.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("PDF report generated.", "success")}>⬇ Export PDF</button>
          <button className="btn btn-outline" onClick={() => toast("XLSX export ready.", "success")}>⬇ Export XLSX</button>
          <button className="btn btn-solid"   onClick={() => toast("Report scheduled.", "success")}>📅 Schedule</button>
        </div>
      </div>

      <div className="grid grid-4 mb-l">
        <div className="kpi"><div className="kpi-label">Transactions Today</div><div className="kpi-val">{txCount}</div><div className="kpi-sub delta-up">▲ 18% vs yesterday</div></div>
        <div className="kpi"><div className="kpi-label">Value Today</div><div className="kpi-val">{aed(totalAed)}</div><div className="kpi-sub delta-up">▲ 12.4% WoW</div></div>
        <div className="kpi"><div className="kpi-label">Pending Approval</div><div className="kpi-val" style={{color:"var(--orange)"}}>{pending}</div><div className="kpi-sub">Checker queue · SLA 2h</div></div>
        <div className="kpi"><div className="kpi-label">STP Success</div><div className="kpi-val" style={{color:"var(--green)"}}>{success} / {txCount}</div><div className="kpi-sub delta-up">98.4% MTD</div></div>
      </div>

      <div className="grid grid-2-1 mb-l">
        <div className="card">
          <h3>Transaction Volume · Last 7 Days</h3>
          <div className="chart-box">
            <Bar data={trendData}
              options={{ responsive:true, maintainAspectRatio:false,
                plugins:{legend:{position:"bottom"}},
                scales:{x:{stacked:true,grid:{display:false}}, y:{stacked:true,grid:{color:"#F1F5F9"}}} }} />
          </div>
        </div>
        <div className="card">
          <h3>Corridor Mix · 30 Days</h3>
          <div className="chart-box">
            <Doughnut data={corridorData}
              options={{ responsive:true, maintainAspectRatio:false, cutout:"60%",
                plugins:{legend:{position:"right"}} }} />
          </div>
        </div>
      </div>

      <div className="grid grid-2 mb-l">
        <div className="card">
          <h3>12-Week Value Trend (AED mn)</h3>
          <div className="chart-box">
            <Line data={valueData}
              options={{ responsive:true, maintainAspectRatio:false,
                plugins:{legend:{display:false}},
                scales:{y:{grid:{color:"#F1F5F9"}},x:{grid:{display:false}}} }} />
          </div>
        </div>
        <div className="card">
          <div className="row-between mb-m">
            <h3>Live FX Rates</h3>
            <span className="muted small">Refreshed live</span>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Pair</th><th className="num">Bid</th><th className="num">Mid</th><th className="num">Ask</th></tr></thead>
              <tbody>
                {data.fx.map(r => (
                  <tr key={r.pair}>
                    <td><b>{r.pair}</b></td>
                    <td className="num">{(+r.bid).toFixed(4)}</td>
                    <td className="num">{(+r.mid).toFixed(4)}</td>
                    <td className="num">{(+r.ask).toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row-between mb-m">
          <h3>Recent Transactions</h3>
          <button className="btn btn-outline btn-sm" onClick={() => toast("Filter coming soon.", "warn")}>Filter</button>
        </div>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>TX Ref</th><th>Type</th><th>Beneficiary</th><th>Country</th><th className="num">Amount</th><th className="num">AED</th><th>Status</th></tr></thead>
            <tbody>
              {txs.slice(0,8).map(t => (
                <tr key={t.id}>
                  <td className="row-link">{t.tx_ref}</td>
                  <td><span className="badge badge-teal">{t.tx_type}</span></td>
                  <td>{t.beneficiary_label}</td>
                  <td>{t.country_iso2}</td>
                  <td className="num">{t.currency} {fmt(t.amount)}</td>
                  <td className="num">{fmt(t.aed_equivalent)}</td>
                  <td><Badge status={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
