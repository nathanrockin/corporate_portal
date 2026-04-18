import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    corp:  "IX-CORP-00421",
    login: "nathan.g",
    password: "demo-access",
    role:  "Maker"
  });
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const onChange = e => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await login({ login: form.login, password: form.password, role: form.role });
      toast(`Welcome, ${u.name} · signed in as ${u.role}`, "success");
      nav("/dashboard");
    } catch (err) {
      toast(err.message || "Login failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="login-wrap">
      <div className="login-left">
        <div className="brand">
          <div className="brand-mark">IX</div>
          <div>
            <div className="brand-name">Index Exchange</div>
            <div className="brand-sub">Corporate Portal</div>
          </div>
        </div>
        <h1 className="login-headline">Self-service remittance<br/>for your enterprise.</h1>
        <p className="login-tag">Onboard, transact, and reconcile — without a branch visit.</p>
        <ul className="login-features">
          <li>Corporate onboarding with digital KYC</li>
          <li>Maker-Checker workflows &amp; role-based access</li>
          <li>Bulk remittance, WPS salary runs &amp; FX trades</li>
          <li>Real-time dashboards, CBUAE-aligned reporting</li>
        </ul>
        <div className="login-footer">GCC Data Residency · Azure UAE North · CBUAE Licensed</div>
      </div>

      <div className="login-right">
        <form className="login-card" onSubmit={onSubmit} autoComplete="off">
          <h2>Sign in</h2>
          <p className="muted">Demo credentials are pre-filled · backed by PostgreSQL.</p>

          <label>Corporate ID</label>
          <input name="corp" value={form.corp} onChange={onChange} />

          <label>User ID</label>
          <input name="login" value={form.login} onChange={onChange} />

          <label>Password</label>
          <input name="password" type="password" value={form.password} onChange={onChange} />

          <label>Role</label>
          <select name="role" value={form.role} onChange={onChange}>
            <option value="Admin">Corporate Admin</option>
            <option value="Maker">Maker (Initiator)</option>
            <option value="Checker">Checker (Approver)</option>
            <option value="Viewer">Viewer (Read-only)</option>
          </select>

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to Portal"}
          </button>
          <div className="login-help">
            <a href="#">Forgot password?</a>
            <span>·</span>
            <a href="#">Register your company</a>
          </div>
        </form>
      </div>
    </section>
  );
}
