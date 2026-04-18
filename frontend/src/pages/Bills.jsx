import { useEffect, useState } from "react";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Bills() {
  const toast = useToast();
  const [billers, setBillers] = useState([]);
  const [bills, setBills]     = useState([]);
  const [selected, setSel]    = useState(new Set());

  const load = () => {
    api.billers().then(r => setBillers(r.billers || [])).catch(e => toast(e.message, "error"));
    api.pendingBills().then(r => {
      setBills(r.bills || []);
      setSel(new Set((r.bills || []).map(b => b.id)));
    }).catch(e => toast(e.message, "error"));
  };
  useEffect(load, []);

  const toggle = (id) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSel(s);
  };

  const total = bills
    .filter(b => selected.has(b.id))
    .reduce((a,b) => a + Number(b.amount_aed), 0);

  const pay = async () => {
    try {
      const r = await api.payBills({ bill_ids: [...selected] });
      toast(`Paid ${r.count} bills · settlement confirmed.`, "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const paidThisMonth = 186540;   // illustrative for KPI

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Bill Payments</h2>
          <p className="page-sub">UAE Direct Debit (DDS) / biller integration · real-time settlement for utilities, telecom, govt &amp; tolls.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("Auto-pay rules editor opened.", "success")}>⚙ Auto-Pay Rules</button>
          <button className="btn btn-solid" onClick={() => toast("Select a biller below.", "warn")}>+ Pay New Bill</button>
        </div>
      </div>

      <div className="grid grid-3 mb-l">
        <div className="kpi"><div className="kpi-label">Paid this Month</div><div className="kpi-val">{aed(paidThisMonth)}</div><div className="kpi-sub muted">14 bills</div></div>
        <div className="kpi"><div className="kpi-label">Pending / Due</div>
          <div className="kpi-val" style={{color:"var(--orange)"}}>{aed(bills.reduce((a,b) => a+Number(b.amount_aed), 0))}</div>
          <div className="kpi-sub muted">{bills.length} bills</div></div>
        <div className="kpi"><div className="kpi-label">Auto-Pay Enabled</div><div className="kpi-val">{bills.filter(b=>b.autopay).length}</div><div className="kpi-sub muted">Subscriptions linked</div></div>
      </div>

      <div className="card mb-l">
        <h3>Biller Categories</h3>
        <p className="card-sub">Connected to CBUAE-regulated Direct Debit System and live biller APIs.</p>
        <div className="tile-grid">
          {billers.map(b => (
            <div key={b.id} className="tile" onClick={() => toast(`Routing to ${b.code}…`, "success")}>
              <div className="tile-icon">{b.icon}</div>
              <h4>{b.name}</h4>
              <p>{b.category} · {b.is_enabled ? "Available" : "Offline"}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-2-1">
        <div className="card">
          <div className="row-between mb-m">
            <h3>Pending Bills</h3>
            <button className="btn btn-solid btn-sm" onClick={pay} disabled={!selected.size}>Pay Selected ({selected.size})</button>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th style={{ width:28 }}></th><th>Biller</th><th>Consumer</th><th>Account</th><th>Due</th><th className="num">Amount (AED)</th><th>Status</th></tr>
              </thead>
              <tbody>
                {bills.map(b => (
                  <tr key={b.id}>
                    <td><input type="checkbox" checked={selected.has(b.id)} onChange={() => toggle(b.id)} /></td>
                    <td><b>{b.biller_code}</b></td>
                    <td>{b.label}</td>
                    <td className="mono">{b.consumer_ref}</td>
                    <td className="mono">{b.due_date?.slice(0,10)}</td>
                    <td className="num">{fmt(b.amount_aed)}</td>
                    <td><Badge status={b.status} /></td>
                  </tr>
                ))}
                {bills.length === 0 && <tr><td colSpan={7} className="muted small">No pending bills.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h3>Payment Summary</h3>
          <div className="row-between small mb-s"><span className="muted">Selected</span><b>{selected.size} bills</b></div>
          <div className="row-between small mb-s"><span className="muted">Gross amount</span><b>{aed(total)}</b></div>
          <div className="row-between small mb-s"><span className="muted">Processing fee</span><b>AED 4.00</b></div>
          <div className="row-between small mb-s"><span className="muted">Autopay discount</span><b style={{color:"var(--green)"}}>- AED 50.00</b></div>
          <div className="divider"></div>
          <div className="row-between"><b>Total Debit</b><b style={{ fontSize:18, color:"var(--teal-d)" }}>{aed(total + 4 - 50)}</b></div>
          <button className="btn btn-solid mt-m" style={{ width:"100%" }} onClick={pay} disabled={!selected.size}>Confirm Payment</button>
          <div className="hint mt-s">Settlement is real-time · biller confirmation within 30 seconds.</div>
        </div>
      </div>
    </>
  );
}
