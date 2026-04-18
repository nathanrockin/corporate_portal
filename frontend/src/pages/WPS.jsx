import { useEffect, useState } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

ChartJS.register(ArcElement, Tooltip, Legend);

export default function WPS() {
  const toast = useToast();
  const [employer, setEmployer] = useState(null);
  const [stats, setStats]       = useState({ employees: 0, last_gross: 0 });
  const [employees, setEmp]     = useState([]);
  const [runs, setRuns]         = useState([]);

  const load = () => {
    api.wpsEmployer().then(r => { setEmployer(r.employer); setStats(r.stats); }).catch(e => toast(e.message, "error"));
    api.wpsEmployees().then(r => setEmp(r.employees || [])).catch(() => {});
    api.wpsRuns().then(r => setRuns(r.runs || [])).catch(e => toast(e.message, "error"));
  };
  useEffect(load, []);

  const current = runs.find(r => r.status === "PendingCheck" || r.status === "Draft" || r.status === "Validated");

  const release = async () => {
    if (!current) return toast("No pending run to release.", "warn");
    try {
      await api.releaseWps(current.id);
      toast("Payroll released to MOHRE · EDS expected T+1.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const breakdown = {
    labels: ["Basic","Allowances","Overtime","Bonus"],
    datasets: [{
      data: [1246800, 412500, 94400, 88600],
      backgroundColor: ["#14B8B8","#2563EB","#F59E0B","#7C3AED"]
    }]
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">WPS File Processing &amp; Salary Management</h2>
          <p className="page-sub">UAE Wage Protection System · SIF 1.7 generation, MOHRE submission &amp; EDS reconciliation.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("SIF v1.7 template downloaded.", "success")}>⬇ SIF Template</button>
          <button className="btn btn-solid"   onClick={() => toast("Upload your SIF file to start a new run.", "warn")}>+ New Payroll Run</button>
        </div>
      </div>

      <div className="grid grid-4 mb-l">
        <div className="kpi"><div className="kpi-label">Employees (Active)</div><div className="kpi-val">{stats.employees}</div><div className="kpi-sub muted">MOHRE registered</div></div>
        <div className="kpi"><div className="kpi-label">Last Payroll</div><div className="kpi-val">{aed(runs.find(r => r.status === "Settled")?.total_aed || 0)}</div><div className="kpi-sub muted">{runs.find(r => r.status === "Settled")?.run_ref || "—"}</div></div>
        <div className="kpi"><div className="kpi-label">MOHRE Compliance</div><div className="kpi-val" style={{color:"var(--green)"}}>100%</div><div className="kpi-sub muted">12-month streak</div></div>
        <div className="kpi"><div className="kpi-label">Next Cut-off</div><div className="kpi-val">3d 12h</div><div className="kpi-sub muted">MOHRE deadline</div></div>
      </div>

      {employer && (
        <div className="card mb-l">
          <h3>Employer Registration (MOHRE)</h3>
          <div className="grid grid-3">
            <div><div className="small muted">Employer EID</div><b className="mono">{employer.employer_eid}</b></div>
            <div><div className="small muted">MOHRE Reference</div><b className="mono">{employer.mohre_ref}</b></div>
            <div><div className="small muted">WPS Agent</div><b className="mono">{employer.agent_code} · Index Exchange LLC</b></div>
            <div><div className="small muted">Bank Code</div><b className="mono">{employer.bank_code}</b></div>
            <div><div className="small muted">SIF Version</div><b>{employer.sif_version}</b></div>
            <div><div className="small muted">Return File</div><b>EDS within 24 hrs</b></div>
          </div>
        </div>
      )}

      {current && (
        <div className="grid grid-2-1 mb-l">
          <div className="card">
            <div className="row-between mb-m">
              <h3>{current.run_ref}</h3>
              <Badge status={current.status} />
            </div>

            <div className="stepper">
              <div className="step done"><div className="step-num">✓</div><div className="step-label">Upload SIF</div></div>
              <div className="step done"><div className="step-num">✓</div><div className="step-label">Validate</div></div>
              <div className="step current"><div className="step-num">3</div><div className="step-label">Approve</div></div>
              <div className="step"><div className="step-num">4</div><div className="step-label">MOHRE Submit</div></div>
              <div className="step"><div className="step-num">5</div><div className="step-label">EDS Reconcile</div></div>
            </div>

            <div className="file-item mb-m">
              <span style={{ fontSize:18 }}>📄</span>
              <div style={{ flex:1 }}>
                <b>{current.run_ref}.sif</b>
                <div className="small muted">{current.employees} employees · SIF v{employer?.sif_version || "1.7"}</div>
              </div>
              <span className="badge badge-green">Validated</span>
            </div>

            <div className="grid grid-4 mb-m">
              <div className="card" style={{ padding:12 }}><div className="kpi-label">Rows</div><div style={{ fontSize:18, fontWeight:700 }}>{current.employees}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label" style={{ color:"var(--green)" }}>Valid</div><div style={{ fontSize:18, fontWeight:700, color:"var(--green)" }}>{current.employees}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label">Net Total</div><div style={{ fontSize:18, fontWeight:700 }}>{aed(current.total_aed)}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label">EDS ETA</div><div style={{ fontSize:18, fontWeight:700 }}>T+1</div></div>
            </div>

            <h3 style={{ fontSize:13 }}>Payroll Preview (sample)</h3>
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Employee ID</th><th>Name</th><th>Dept</th><th className="num">Basic</th><th className="num">Allow</th><th className="num">Net (AED)</th><th>IBAN</th></tr></thead>
                <tbody>
                  {employees.slice(0,6).map(e => (
                    <tr key={e.id}>
                      <td className="mono small">{e.employee_eid}</td>
                      <td><b>{e.full_name}</b></td>
                      <td>{e.department}</td>
                      <td className="num">{fmt(e.basic_aed)}</td>
                      <td className="num">{fmt(e.allowance_aed)}</td>
                      <td className="num"><b>{fmt(Number(e.basic_aed) + Number(e.allowance_aed))}</b></td>
                      <td className="mono small">{e.iban}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="small muted mt-m">Showing {Math.min(6, employees.length)} of {current.employees} · <a href="#">view full roster</a></div>

            <div className="flex gap-m mt-l" style={{ justifyContent:"flex-end" }}>
              <button className="btn btn-outline" onClick={() => toast("Run discarded.")}>Discard Run</button>
              <button className="btn btn-warn"    onClick={() => toast(`${current.run_ref}.sif downloaded.`, "success")}>⬇ Download SIF</button>
              <button className="btn btn-solid"   onClick={release}>Release to MOHRE</button>
            </div>
          </div>

          <div className="card">
            <h3>Salary Breakdown</h3>
            <div className="chart-box">
              <Doughnut data={breakdown}
                options={{ responsive:true, maintainAspectRatio:false, cutout:"60%",
                  plugins:{legend:{position:"bottom"}} }} />
            </div>
            <div className="divider"></div>
            <div className="row-between small mb-s"><span className="muted">Basic</span><b>{aed(1246800)}</b></div>
            <div className="row-between small mb-s"><span className="muted">Allowances</span><b>{aed(412500)}</b></div>
            <div className="row-between small mb-s"><span className="muted">Overtime</span><b>{aed(94400)}</b></div>
            <div className="row-between small mb-s"><span className="muted">Bonus</span><b>{aed(88600)}</b></div>
            <div className="divider"></div>
            <div className="row-between"><b>Net Payroll</b><b style={{ color:"var(--teal-d)", fontSize:16 }}>{aed(current.total_aed)}</b></div>
          </div>
        </div>
      )}

      <div className="card">
        <h3>WPS Run History</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Run Ref</th><th>Month</th><th>Employees</th><th className="num">Net (AED)</th><th>EDS Ref</th><th>Submitted</th><th>Status</th></tr></thead>
            <tbody>
              {runs.map(r => (
                <tr key={r.id}>
                  <td className="mono">{r.run_ref}</td>
                  <td><b>{r.run_month?.slice(0,7)}</b></td>
                  <td>{r.employees}</td>
                  <td className="num">{fmt(r.total_aed)}</td>
                  <td className="mono">{r.eds_ref || "—"}</td>
                  <td className="mono">{r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : "—"}</td>
                  <td><Badge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
