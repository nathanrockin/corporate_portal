import { useEffect, useState } from "react";
import { api, aed, fmt } from "../api.js";
import Modal, { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Remittance() {
  const toast = useToast();
  const [txs, setTxs]     = useState([]);
  const [benes, setBenes] = useState([]);
  const [corp, setCorp]   = useState(null);
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({
    beneficiary_label: "", country_iso2: "PK", currency: "PKR",
    amount: 50000, fx_rate: 0.01324, purpose_code: "PUR-001",
    narration: "", tx_type: "TT"
  });

  const load = () => {
    api.transactions().then(r => setTxs(r.transactions || [])).catch(e => toast(e.message, "error"));
    api.beneficiaries().then(r => setBenes(r.beneficiaries || [])).catch(() => {});
    api.corporate().then(setCorp).catch(() => {});
  };
  useEffect(load, []);

  const submitTx = async () => {
    try {
      const aedEq = +form.amount * +form.fx_rate;
      await api.createTx({
        ...form,
        aed_equivalent: aedEq,
        fee_aed: 12
      });
      toast("Transaction submitted · Checker notified.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const approve = async (id) => {
    try { await api.approveTx(id); toast("Transaction approved.", "success"); load(); }
    catch (e) { toast(e.message, "error"); }
  };

  const filteredTxs = filter === "all"
    ? txs
    : txs.filter(t => {
        if (filter === "pending")  return t.status === "PendingCheck";
        if (filter === "approved") return ["Approved","Processed","Settled"].includes(t.status);
        if (filter === "rejected") return t.status === "Rejected";
        return true;
      });

  const picked = (bi) => {
    const b = benes.find(x => x.id === bi);
    if (!b) return;
    setForm(f => ({ ...f, beneficiary_label: b.full_name, country_iso2: b.country_iso2, currency: b.currency }));
  };

  const aedEq = (+form.amount * +form.fx_rate).toFixed(2);

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Remittance Transaction Initiation</h2>
          <p className="page-sub">Initiate single or recurring remittances · SWIFT, corridor rails &amp; in-country ACH routing.</p>
        </div>
        <div className="page-actions">
          <NewBeneficiaryButton onDone={load} />
          <button className="btn btn-solid" onClick={() => toast("Fill the form on the left.", "warn")}>+ New Remittance</button>
        </div>
      </div>

      <div className="grid grid-1-2 mb-l">
        <div className="card">
          <h3>Quick Send</h3>
          <div className="form-grid one">
            <div className="form-field">
              <label>From Account <span className="req">*</span></label>
              <select>
                {corp?.accounts.map(a => (
                  <option key={a.id}>{a.bank_name} · {a.account_number} · {a.currency} {fmt(a.balance)}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Beneficiary <span className="req">*</span></label>
              <select onChange={e => picked(e.target.value)}>
                <option value="">— select —</option>
                {benes.map(b => (
                  <option key={b.id} value={b.id}>{b.full_name} · {b.country_iso2} · {b.bank_name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-field"><label>Amount <span className="req">*</span></label>
              <input type="number" value={form.amount} onChange={e => setForm({...form, amount:+e.target.value})} />
              <div className="hint">Max per TX: AED 750,000</div>
            </div>
            <div className="form-field"><label>Currency</label>
              <input value={form.currency} onChange={e => setForm({...form, currency:e.target.value})} />
            </div>
            <div className="form-field"><label>Country</label>
              <input value={form.country_iso2} onChange={e => setForm({...form, country_iso2:e.target.value})} />
            </div>
            <div className="form-field"><label>FX Rate</label>
              <input type="number" step="0.0001" value={form.fx_rate}
                onChange={e => setForm({...form, fx_rate:+e.target.value})} />
            </div>
            <div className="form-field full"><label>Purpose of Transfer <span className="req">*</span></label>
              <select value={form.purpose_code} onChange={e => setForm({...form, purpose_code:e.target.value})}>
                <option value="PUR-001">PUR-001 Business/Trade Payment</option>
                <option value="PUR-002">PUR-002 Services Payment</option>
                <option value="PUR-003">PUR-003 Family Support</option>
                <option value="PUR-004">PUR-004 Inter-company Transfer</option>
                <option value="PUR-005">PUR-005 Loan Repayment</option>
              </select>
            </div>
            <div className="form-field full"><label>Narration / Reference</label>
              <input value={form.narration} onChange={e => setForm({...form, narration:e.target.value})}
                placeholder="e.g. INV-2026-0411 · shipment ref SHIP-2041" />
            </div>
          </div>
          <div className="divider"></div>
          <div className="row-between small mb-s"><span className="muted">Indicative Rate</span><b>{form.fx_rate}</b></div>
          <div className="row-between small mb-s"><span className="muted">Service Fee</span><b>AED 12.00</b></div>
          <div className="row-between small mb-s"><span className="muted">AED Equivalent</span><b>{aed(aedEq)}</b></div>
          <div className="row-between mb-m"><b>Total Debit</b><b style={{ fontSize:18, color:"var(--teal-d)" }}>{aed(+aedEq + 12)}</b></div>
          <button className="btn btn-solid" style={{ width:"100%" }} onClick={submitTx}>Submit for Approval →</button>
        </div>

        <div className="card">
          <div className="row-between mb-m">
            <h3>All Remittances</h3>
            <div className="tabs" style={{ margin:0, border:"none" }}>
              {["all","pending","approved","rejected"].map(f => (
                <span key={f}
                  className={"tab " + (filter === f ? "active" : "")}
                  onClick={() => setFilter(f)}>
                  {f.charAt(0).toUpperCase()+f.slice(1)}
                </span>
              ))}
            </div>
          </div>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>TX Ref</th><th>Type</th><th>Beneficiary</th><th className="num">Amount</th><th className="num">AED</th><th>Status</th><th>Maker / Checker</th><th></th></tr></thead>
              <tbody>
                {filteredTxs.map(t => (
                  <tr key={t.id}>
                    <td className="row-link">{t.tx_ref}</td>
                    <td><span className="badge badge-teal">{t.tx_type}</span></td>
                    <td>{t.beneficiary_label}</td>
                    <td className="num">{t.currency} {fmt(t.amount)}</td>
                    <td className="num">{fmt(t.aed_equivalent)}</td>
                    <td><Badge status={t.status} /></td>
                    <td className="small">{t.maker_name || "—"}<br/><span className="muted">→ {t.checker_name || "—"}</span></td>
                    <td>
                      {t.status === "PendingCheck"
                        ? <button className="btn btn-solid btn-sm" onClick={() => approve(t.id)}>Approve</button>
                        : <button className="btn btn-outline btn-sm">Details</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Approved Beneficiaries</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Name</th><th>Country</th><th>Bank</th><th>Account / IBAN</th><th>Currency</th><th>Status</th></tr></thead>
            <tbody>
              {benes.map(b => (
                <tr key={b.id}>
                  <td><b>{b.full_name}</b></td>
                  <td>{b.country_iso2}</td>
                  <td>{b.bank_name}</td>
                  <td className="mono">{b.account_or_iban}</td>
                  <td>{b.currency}</td>
                  <td><Badge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function NewBeneficiaryButton({ onDone }) {
  const toast = useToast();
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    full_name:"", country_iso2:"IN", bank_name:"", swift_bic:"",
    account_or_iban:"", currency:"INR", purpose:"Vendor"
  });
  const save = async () => {
    try {
      await api.createBene(form);
      toast("Beneficiary saved · screening queued.", "success");
      setShow(false); onDone?.();
    } catch (e) { toast(e.message, "error"); }
  };
  return (
    <>
      <button className="btn btn-outline" onClick={() => setShow(true)}>+ New Beneficiary</button>
      {show && (
        <Modal title="Add New Beneficiary" onClose={() => setShow(false)}
          actions={[
            { label:"Cancel", onClick: () => setShow(false) },
            { label:"Save & Screen", kind:"solid", onClick: save }
          ]}>
          <div className="form-grid">
            <div className="form-field"><label>Beneficiary Name</label>
              <input value={form.full_name} onChange={e => setForm({...form, full_name:e.target.value})}/></div>
            <div className="form-field"><label>Country (ISO2)</label>
              <input value={form.country_iso2} onChange={e => setForm({...form, country_iso2:e.target.value.toUpperCase()})}/></div>
            <div className="form-field"><label>Bank Name</label>
              <input value={form.bank_name} onChange={e => setForm({...form, bank_name:e.target.value})}/></div>
            <div className="form-field"><label>SWIFT / BIC</label>
              <input value={form.swift_bic} onChange={e => setForm({...form, swift_bic:e.target.value})}/></div>
            <div className="form-field"><label>Account / IBAN</label>
              <input value={form.account_or_iban} onChange={e => setForm({...form, account_or_iban:e.target.value})}/></div>
            <div className="form-field"><label>Currency</label>
              <input value={form.currency} onChange={e => setForm({...form, currency:e.target.value.toUpperCase()})}/></div>
          </div>
          <div className="small muted mt-m">Beneficiary will be screened against OFAC, UN and CBUAE sanctions lists before activation.</div>
        </Modal>
      )}
    </>
  );
}
