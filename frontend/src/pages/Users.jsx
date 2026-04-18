import { useEffect, useState } from "react";
import { api, aed } from "../api.js";
import Modal, { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Users() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [show, setShow]   = useState(false);
  const [form, setForm]   = useState({ full_name:"", email:"", login:"", department:"Treasury", role:"Maker", tx_limit_aed:250000 });

  const load = () => {
    api.users().then(r => setUsers(r.users || [])).catch(e => toast(e.message, "error"));
    api.roles().then(r => setRoles(r.roles || [])).catch(() => {});
  };
  useEffect(load, []);

  const createUser = async () => {
    try {
      await api.createUser(form);
      toast("User created · temporary password emailed.", "success");
      setShow(false);
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const active   = users.filter(u => u.status === "Active").length;
  const mfaOn    = users.filter(u => u.mfa_enabled).length;
  const notActive = users.filter(u => u.status !== "Active").length;

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">User Creation &amp; Role-Based Access</h2>
          <p className="page-sub">Role-based access control with maker-checker segregation · MFA enforced by policy.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("CSV import wizard · use template.", "success")}>📥 Import CSV</button>
          <button className="btn btn-solid" onClick={() => setShow(true)}>+ New User</button>
        </div>
      </div>

      <div className="grid grid-4 mb-l">
        <div className="kpi"><div className="kpi-label">Total Users</div><div className="kpi-val">{users.length}</div><div className="kpi-sub muted">Across {roles.length} roles</div></div>
        <div className="kpi"><div className="kpi-label">Active</div><div className="kpi-val" style={{color:"var(--green)"}}>{active}</div><div className="kpi-sub muted">Last 30 days</div></div>
        <div className="kpi"><div className="kpi-label">MFA Enrolled</div><div className="kpi-val">{mfaOn}/{users.length}</div><div className="kpi-sub muted">FIDO2 / TOTP</div></div>
        <div className="kpi"><div className="kpi-label">Locked / Pending</div><div className="kpi-val" style={{color:"var(--orange)"}}>{notActive}</div><div className="kpi-sub muted">Require review</div></div>
      </div>

      <div className="grid grid-2-1 mb-l">
        <div className="card">
          <h3>Users</h3>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Dept</th><th>MFA</th><th>Last Login</th><th>Status</th></tr></thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td><b>{u.full_name}</b></td>
                    <td className="muted">{u.email}</td>
                    <td><span className="badge badge-blue">{u.role}</span></td>
                    <td>{u.department || "—"}</td>
                    <td>{u.mfa_enabled
                      ? <><span className="pill-dot green"></span> On</>
                      : <><span className="pill-dot red"></span> Off</>}</td>
                    <td className="mono">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "—"}</td>
                    <td><Badge status={u.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3>Roles &amp; Permissions</h3>
          {roles.map(r => (
            <div key={r.code} style={{ padding:"12px 0", borderBottom:"1px solid var(--line)" }}>
              <div className="row-between mb-s">
                <b>{r.label}</b>
                <span className="badge badge-teal">{users.filter(u => u.role === r.code).length} users</span>
              </div>
              <div className="flex gap-s" style={{ flexWrap:"wrap" }}>
                {(r.permissions || []).map(p => (
                  <span key={p} className="badge badge-gray">{p}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Maker-Checker Segregation Matrix</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Action</th><th>Maker</th><th>Checker</th><th>Admin</th><th>Viewer</th><th>Threshold (AED)</th></tr></thead>
            <tbody>
              <tr><td>Initiate TT</td><td>✓</td><td>—</td><td>✓</td><td>—</td><td className="mono">Any</td></tr>
              <tr><td>Approve TT &lt; 250k</td><td>—</td><td>✓</td><td>✓</td><td>—</td><td className="mono">≤ 250,000</td></tr>
              <tr><td>Approve TT ≥ 250k</td><td>—</td><td>Dual</td><td>Dual</td><td>—</td><td className="mono">&gt; 250,000</td></tr>
              <tr><td>WPS Release</td><td>—</td><td>✓</td><td>✓</td><td>—</td><td className="mono">Any</td></tr>
              <tr><td>FX Deal Confirm</td><td>—</td><td>✓</td><td>✓</td><td>—</td><td className="mono">Any</td></tr>
              <tr><td>Manage Users</td><td>—</td><td>—</td><td>✓</td><td>—</td><td>—</td></tr>
              <tr><td>View Reports</td><td>✓</td><td>✓</td><td>✓</td><td>✓</td><td>—</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      {show && (
        <Modal title="Invite New User" onClose={() => setShow(false)}
          actions={[
            { label:"Cancel", onClick: () => setShow(false) },
            { label:"Send Invite", kind:"solid", onClick: createUser }
          ]}>
          <div className="form-grid">
            <div className="form-field"><label>Full Name</label>
              <input value={form.full_name} onChange={e => setForm({...form, full_name:e.target.value})} /></div>
            <div className="form-field"><label>Work Email</label>
              <input value={form.email} onChange={e => setForm({...form, email:e.target.value})} /></div>
            <div className="form-field"><label>Login</label>
              <input value={form.login} onChange={e => setForm({...form, login:e.target.value})} /></div>
            <div className="form-field"><label>Department</label>
              <select value={form.department} onChange={e => setForm({...form, department:e.target.value})}>
                <option>Treasury</option><option>Payroll</option><option>Finance</option><option>Audit</option><option>HR</option>
              </select></div>
            <div className="form-field"><label>Role</label>
              <select value={form.role} onChange={e => setForm({...form, role:e.target.value})}>
                {roles.map(r => <option key={r.code} value={r.code}>{r.label}</option>)}
              </select></div>
            <div className="form-field"><label>TX Limit (AED)</label>
              <input type="number" value={form.tx_limit_aed}
                onChange={e => setForm({...form, tx_limit_aed: Number(e.target.value)})} /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
