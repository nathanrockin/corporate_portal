import { useEffect, useState } from "react";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Bulk() {
  const toast = useToast();
  const [batches, setBatches] = useState([]);
  const [pending, setPending] = useState({
    file_name: "vendor_payments_apr_wk3.csv",
    row_count: 37, valid: 35, warnings: 2, errors: 0, total_aed: 612400
  });

  const load = () =>
    api.bulkBatches().then(r => setBatches(r.batches || [])).catch(e => toast(e.message, "error"));
  useEffect(load, []);

  const submit = async () => {
    try {
      await api.createBatch({
        file_name:   pending.file_name,
        file_format: "CSV",
        row_count:   pending.row_count,
        total_aed:   pending.total_aed
      });
      toast("Bulk batch submitted · 2 checker approvals pending.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Bulk Transaction File Upload</h2>
          <p className="page-sub">Upload CSV / XLSX / ISO 20022 pain.001 files for batch remittances &amp; supplier payments.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("Template ix-bulk-v1.csv downloaded.", "success")}>⬇ Download Template</button>
          <button className="btn btn-solid"   onClick={() => toast("Drop your file in the upload zone.", "warn")}>+ Upload Bulk File</button>
        </div>
      </div>

      <div className="grid grid-2-1 mb-l">
        <div className="card">
          <h3>Upload New Batch</h3>
          <div className="file-drop" onClick={() => toast("Click simulated · file validated.", "success")}>
            <div className="fd-icon">📁</div>
            <div><b>Drag &amp; drop your file</b> or click to browse</div>
            <div className="fd-hint">CSV, XLSX, XML (ISO 20022 pain.001) · Max 10 MB · Up to 5,000 rows</div>
          </div>

          <div className="file-item mt-m">
            <span style={{ fontSize:18 }}>📄</span>
            <div style={{ flex:1 }}>
              <b>{pending.file_name}</b>
              <div className="small muted">{pending.row_count} rows · 142 KB · Validated</div>
            </div>
            <span className="badge badge-green">Validated</span>
          </div>

          <div className="mt-l">
            <h3 style={{ fontSize:13 }}>Validation Summary</h3>
            <div className="grid grid-4 mb-m">
              <div className="card" style={{ padding:12 }}><div className="kpi-label">Total Rows</div><div style={{ fontSize:20, fontWeight:700 }}>{pending.row_count}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label" style={{ color:"var(--green)" }}>Valid</div><div style={{ fontSize:20, fontWeight:700, color:"var(--green)" }}>{pending.valid}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label" style={{ color:"var(--orange)" }}>Warnings</div><div style={{ fontSize:20, fontWeight:700, color:"var(--orange)" }}>{pending.warnings}</div></div>
              <div className="card" style={{ padding:12 }}><div className="kpi-label" style={{ color:"var(--red)" }}>Errors</div><div style={{ fontSize:20, fontWeight:700, color:"var(--red)" }}>{pending.errors}</div></div>
            </div>
            <div className="small muted">Warnings · Row 14 · IFSC checksum mismatch · Row 27 · beneficiary above daily limit (will require dual approval).</div>
          </div>

          <div className="mt-l">
            <h3 style={{ fontSize:13 }}>Preview (first 5 rows)</h3>
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>#</th><th>Beneficiary</th><th>Country</th><th>Bank / IBAN</th><th>Currency</th><th className="num">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  <tr><td>1</td><td>Rahman Industries</td><td>PK</td><td className="mono">HABB…834102</td><td>PKR</td><td className="num">4,850,000</td><td><Badge status="Approved"/></td></tr>
                  <tr><td>2</td><td>Nile Textile</td><td>EG</td><td className="mono">CIB…0101</td><td>USD</td><td className="num">12,400</td><td><Badge status="Approved"/></td></tr>
                  <tr><td>3</td><td>Colombo Spice House</td><td>LK</td><td className="mono">COMB…1123</td><td>LKR</td><td className="num">240,000</td><td><Badge status="Approved"/></td></tr>
                  <tr><td>4</td><td>Kumar Jewelers</td><td>IN</td><td className="mono">HDFC…6781</td><td>INR</td><td className="num">840,000</td><td><Badge status="Approved"/></td></tr>
                  <tr><td>5</td><td>Manila Trade Partners</td><td>PH</td><td className="mono">BDO…6700</td><td>PHP</td><td className="num">180,000</td><td><Badge status="Pending"/></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex gap-m mt-l" style={{ justifyContent:"flex-end" }}>
            <button className="btn btn-outline" onClick={() => toast("Batch discarded.")}>Discard</button>
            <button className="btn btn-warn"    onClick={() => toast("2 warnings opened for review.", "warn")}>Review Warnings</button>
            <button className="btn btn-solid"   onClick={submit}>Submit {pending.row_count} Transactions</button>
          </div>
        </div>

        <div className="card">
          <h3>Batch History</h3>
          {batches.map(b => (
            <div key={b.id} style={{ padding:"12px 0", borderBottom:"1px solid var(--line)" }}>
              <div className="row-between mb-s">
                <b className="small">{b.file_name}</b>
                <Badge status={b.status} />
              </div>
              <div className="small muted">{b.batch_ref} · {b.row_count} rows · {aed(b.total_aed)}</div>
              <div className="small muted">Uploaded {new Date(b.uploaded_at).toLocaleString()}</div>
            </div>
          ))}
          {batches.length === 0 && <div className="small muted">No batches yet.</div>}
        </div>
      </div>

      <div className="card">
        <h3>Supported File Formats</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Format</th><th>Max Rows</th><th>Schema</th><th>Use Case</th></tr></thead>
            <tbody>
              <tr><td><b>CSV (UTF-8)</b></td><td>5,000</td><td className="mono">ix-bulk-v1.csv</td><td>Vendor &amp; supplier payments</td></tr>
              <tr><td><b>XLSX</b></td><td>5,000</td><td className="mono">ix-bulk-v1.xlsx</td><td>Mixed-currency batch</td></tr>
              <tr><td><b>ISO 20022</b></td><td>10,000</td><td className="mono">pain.001.001.09</td><td>Bank-to-bank SWIFT GPI batch</td></tr>
              <tr><td><b>SIF 1.7</b></td><td>15,000</td><td className="mono">WPS SIF v1.7</td><td>WPS payroll (module 08)</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
