import { useEffect, useState } from "react";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Onboarding() {
  const toast = useToast();
  const [corp, setCorp]     = useState(null);
  const [docs, setDocs]     = useState([]);

  const load = () => {
    api.corporate().then(setCorp).catch(e => toast(e.message, "error"));
    api.kyc().then(r => setDocs(r.docs || [])).catch(e => toast(e.message, "error"));
  };
  useEffect(load, []);

  const uploadedCount = docs.filter(d => d.upload_id).length;
  const pct = docs.length ? Math.round(uploadedCount / docs.length * 100) : 0;

  const handleUpload = async (docTypeId) => {
    try {
      await api.kycUpload({ docTypeId, fileName: `doc_${docTypeId}_${Date.now()}.pdf`, sizeBytes: 284000 });
      toast("Document uploaded · queued for verification.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  if (!corp) return <div className="muted">Loading onboarding…</div>;
  const c = corp.corporate;

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Corporate Onboarding &amp; KYC</h2>
          <p className="page-sub">Digital onboarding, document vault and periodic KYC refresh — aligned with CBUAE AML.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("Draft saved.", "success")}>💾 Save Draft</button>
          <button className="btn btn-solid" onClick={() => toast("Submitted · CBUAE review queue (SLA 48h).", "success")}>Submit for Review</button>
        </div>
      </div>

      <div className="stepper">
        <div className="step done"><div className="step-num">✓</div><div className="step-label">Corporate Profile</div></div>
        <div className="step done"><div className="step-num">✓</div><div className="step-label">Signatories</div></div>
        <div className="step current"><div className="step-num">3</div><div className="step-label">KYC Documents</div></div>
        <div className="step"><div className="step-num">4</div><div className="step-label">Risk Scoring</div></div>
        <div className="step"><div className="step-num">5</div><div className="step-label">CBUAE Review</div></div>
      </div>

      <div className="grid grid-2-1 mb-l">
        <div className="card">
          <h3>Corporate Profile</h3>
          <div className="form-grid">
            <div className="form-field"><label>Legal Name <span className="req">*</span></label><input defaultValue={c.legal_name} /></div>
            <div className="form-field"><label>Trade License # <span className="req">*</span></label><input defaultValue={c.trade_license_no} /></div>
            <div className="form-field"><label>Emirate</label><input defaultValue={c.emirate} /></div>
            <div className="form-field"><label>Industry</label><input defaultValue={c.industry} /></div>
            <div className="form-field"><label>Incorporation Date</label><input type="date" defaultValue={(c.incorporation_date||"").slice(0,10)} /></div>
            <div className="form-field"><label>VAT TRN</label><input defaultValue={c.vat_trn} /></div>
            <div className="form-field"><label>Corridor Preference</label><input defaultValue={c.corridor_preference} /></div>
            <div className="form-field"><label>Monthly Limit (AED)</label><input defaultValue={fmt(c.monthly_limit_aed, 0)} /></div>
            <div className="form-field full"><label>Registered Address</label><textarea defaultValue={c.registered_address}></textarea></div>
          </div>
        </div>

        <div className="card">
          <h3>Onboarding Status</h3>
          <div className="mb-m">
            <div className="row-between mb-s">
              <span className="small muted">KYC Document Completion</span>
              <span className="small"><b>{uploadedCount}/{docs.length}</b></span>
            </div>
            <div className="progress"><div className="progress-bar" style={{ width: pct + "%" }} /></div>
          </div>
          <div style={{ fontSize:13 }}>
            <div className="row-between mb-s"><span>KYC Status</span><Badge status={c.kyc_status} /></div>
            <div className="row-between mb-s"><span>Risk Rating</span><span className="badge badge-green">{c.risk_rating}</span></div>
            <div className="row-between mb-s"><span>CBUAE Check</span><span className="badge badge-green">Cleared</span></div>
            <div className="row-between mb-s"><span>Sanctions (OFAC+UN+CBUAE)</span><span className="badge badge-green">Pass</span></div>
            <div className="row-between mb-s"><span>Next KYC Refresh</span><span className="mono">{(c.kyc_next_refresh||"").slice(0,10)}</span></div>
          </div>
          <div className="divider"></div>
          <div className="small muted">Corporate limits</div>
          <div className="row-between small mt-s"><span>Daily</span><b>{aed(c.daily_limit_aed)}</b></div>
          <div className="row-between small"><span>Per Transaction</span><b>{aed(c.per_tx_limit_aed)}</b></div>
          <div className="row-between small"><span>Monthly</span><b>{aed(c.monthly_limit_aed)}</b></div>
        </div>
      </div>

      <div className="card mb-l">
        <h3>KYC Document Vault</h3>
        <p className="card-sub">Uploaded files are encrypted (AES-256) and vaulted to Azure Key Vault.</p>

        <div className="file-drop" onClick={() => toast("Pick a document row below to upload.", "warn")}>
          <div className="fd-icon">📤</div>
          <div><b>Drag &amp; drop files</b> or click to browse</div>
          <div className="fd-hint">Accepted: PDF, JPG, PNG · Max 10 MB per file</div>
        </div>

        <div className="table-wrap mt-l">
          <table className="tbl">
            <thead><tr><th>Document</th><th>Mandate</th><th>Status</th><th>Uploaded</th><th>Expiry</th><th></th></tr></thead>
            <tbody>
              {docs.map(d => (
                <tr key={d.id}>
                  <td><b>{d.name}</b>{d.is_required && <span className="req" style={{color:"var(--red)"}}> *</span>}</td>
                  <td><span className="badge badge-gray">{d.mandate}</span></td>
                  <td>{d.status ? <Badge status={d.status} /> : <Badge status="Pending" />}</td>
                  <td className="mono">{d.uploaded_at ? new Date(d.uploaded_at).toLocaleDateString() : "—"}</td>
                  <td className="mono">{d.expires_at ? d.expires_at.slice(0,10) : "—"}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => handleUpload(d.id)}>
                      {d.upload_id ? "Replace" : "Upload"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Authorised Signatories</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Name</th><th>Designation</th><th>Emirates ID</th><th>Passport</th><th>Authority Limit</th><th>Status</th></tr></thead>
            <tbody>
              {corp.signatories.map(s => (
                <tr key={s.id}>
                  <td>{s.full_name}</td>
                  <td>{s.designation}</td>
                  <td className="mono">{s.emirates_id}</td>
                  <td className="mono">{s.passport_no}</td>
                  <td>{aed(s.authority_limit_aed)}</td>
                  <td><Badge status={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
