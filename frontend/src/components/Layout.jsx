import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { useToast } from "./Toast.jsx";
import { useEffect, useState } from "react";
import { api, aed } from "../api.js";
import Modal from "./Modal.jsx";

const NAV = [
  { to: "/dashboard",    num: "01", label: "Dashboard & Reports" },
  { to: "/onboarding",   num: "02", label: "Corporate Onboarding & KYC" },
  { to: "/users",        num: "03", label: "User & Role Management" },
  { to: "/remittance",   num: "04", label: "Remittance Initiation" },
  { to: "/bills",        num: "05", label: "Bill Payments" },
  { to: "/bulk",         num: "06", label: "Bulk Transaction Upload" },
  { to: "/fx",           num: "07", label: "Bulk Currency Buy & Sell" },
  { to: "/wps",          num: "08", label: "WPS & Salary Management" }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav   = useNavigate();
  const loc   = useLocation();
  const toast = useToast();

  const [kpi, setKpi]         = useState({ count: 0, value: 0 });
  const [notifs, setNotifs]   = useState([]);
  const [showNotif, setShow]  = useState(false);

  useEffect(() => {
    api.dashboard()
      .then(d => setKpi({ count: +d.kpis.tx_count || 0, value: +d.kpis.tx_value || 0 }))
      .catch(() => {});
    api.notifications()
      .then(r => setNotifs(r.notifications || []))
      .catch(() => {});
  }, [loc.pathname]);

  const current = NAV.find(n => n.to === loc.pathname) || NAV[0];

  const handleSignOut = () => {
    logout();
    toast("Signed out.");
    nav("/login");
  };

  return (
    <div className="portal">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark sm">IX</div>
          <div>
            <div className="sb-name">Index Exchange</div>
            <div className="sb-sub">Corporate Portal</div>
          </div>
        </div>
        <nav className="nav">
          {NAV.map(n => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}
            >
              <span className="ni-num">{n.num}</span>
              <span className="ni-label">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="env-badge">UAT · UAE North</div>
          <div className="v-badge">v1.0 · PostgreSQL 15 · Phase-02</div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="tb-left">
            <div className="crumbs">
              <span>Corporate Portal</span>
              <span className="crumb-sep">›</span>
              <span>{current.label}</span>
            </div>
          </div>
          <div className="tb-right">
            <div className="quick-kpi">
              <span className="qk-label">Today</span>
              <span className="qk-val">{kpi.count} TX</span>
              <span className="qk-val">{aed(kpi.value)}</span>
            </div>
            <div className="bell" onClick={() => setShow(true)}>{notifs.length}</div>
            <div className="user-chip">
              <div className="uc-avatar">{user?.initials || "U"}</div>
              <div className="uc-meta">
                <div className="uc-name">{user?.name}</div>
                <div className="uc-role">{user?.role}</div>
              </div>
              <button className="btn-ghost" onClick={handleSignOut}>Sign out</button>
            </div>
          </div>
        </header>

        <section className="page">
          <Outlet />
        </section>
      </main>

      {showNotif && (
        <Modal title="Notifications" onClose={() => setShow(false)}
               actions={[{ label: "Close", onClick: () => setShow(false) }]}>
          {notifs.length === 0
            ? <p className="muted">No notifications.</p>
            : notifs.map(n => (
                <div key={n.id} style={{ padding:"10px 0", borderBottom:"1px solid var(--line)" }}>
                  <div className="small muted">{new Date(n.created_at).toLocaleString()}</div>
                  <div><b>{n.title}</b></div>
                  <div className="small">{n.message}</div>
                </div>
              ))}
        </Modal>
      )}
    </div>
  );
}
