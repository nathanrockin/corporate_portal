import { useEffect, useState } from "react";
import { api, aed, fmt } from "../api.js";
import { Badge } from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function FX() {
  const toast = useToast();
  const [rates, setRates] = useState([]);
  const [deals, setDeals] = useState([]);
  const [corp, setCorp]   = useState(null);
  const [form, setForm]   = useState({
    tenor:"Spot", side:"Buy", pair:"USD/AED",
    notional: 250000, rate: 3.6732, brokerage_aed: 450
  });

  const load = () => {
    api.fxRates().then(r => setRates(r.rates || [])).catch(e => toast(e.message, "error"));
    api.fxDeals().then(r => setDeals(r.deals || [])).catch(e => toast(e.message, "error"));
    api.corporate().then(setCorp).catch(() => {});
  };
  useEffect(load, []);

  const execute = async () => {
    try {
      const aedEq = form.side === "Buy" ? form.notional * form.rate : form.notional * form.rate;
      await api.createDeal({
        ...form,
        aed_equivalent: aedEq,
        settlement_date: new Date().toISOString().slice(0,10)
      });
      toast("Deal submitted · rate locked · checker notified.", "success");
      load();
    } catch (e) { toast(e.message, "error"); }
  };

  const pickRate = (r, side) => {
    setForm(f => ({
      ...f, pair:r.pair, rate: side === "Buy" ? +r.ask : +r.bid, side
    }));
    toast(`Quote loaded · ${r.pair} ${side} @ ${side === "Buy" ? r.ask : r.bid}`, "success");
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Bulk Currency Buy &amp; Sell</h2>
          <p className="page-sub">Live rates from multiple liquidity providers · block trades, RFQ, spot &amp; forward contracts.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-outline" onClick={() => toast("Trade history opened.", "success")}>📊 Trade History</button>
          <button className="btn btn-solid"   onClick={() => toast("RFQ sent to 4 LPs. Responses in 15s.", "success")}>+ Request Quote (RFQ)</button>
        </div>
      </div>

      <div className="grid grid-4 mb-l">
        <div className="kpi"><div className="kpi-label">Open Deals</div><div className="kpi-val">{deals.filter(d=>d.status!=="Processed"&&d.status!=="Settled").length}</div><div className="kpi-sub muted">Across currency pairs</div></div>
        <div className="kpi"><div className="kpi-label">MTD Volume</div><div className="kpi-val">{aed(24.8e6)}</div><div className="kpi-sub delta-up">▲ 8.3%</div></div>
        <div className="kpi"><div className="kpi-label">Realised P&amp;L (MTD)</div><div className="kpi-val" style={{color:"var(--green)"}}>{aed(41280)}</div><div className="kpi-sub delta-up">▲</div></div>
        <div className="kpi"><div className="kpi-label">Avg Spread</div><div className="kpi-val">12 pips</div><div className="kpi-sub muted">vs mid</div></div>
      </div>

      <div className="grid grid-1-2 mb-l">
        <div className="card">
          <h3>New FX Deal</h3>
          <div className="form-grid">
            <div className="form-field"><label>Deal Type</label>
              <select value={form.tenor} onChange={e => setForm({...form, tenor:e.target.value})}>
                <option>Spot</option><option>Forward30</option><option>Forward60</option><option>Forward90</option>
              </select></div>
            <div className="form-field"><label>Side</label>
              <select value={form.side} onChange={e => setForm({...form, side:e.target.value})}>
                <option>Buy</option><option>Sell</option>
              </select></div>
            <div className="form-field"><label>Pair</label>
              <select value={form.pair} onChange={e => setForm({...form, pair:e.target.value})}>
                {rates.map(r => <option key={r.pair}>{r.pair}</option>)}
              </select></div>
            <div className="form-field"><label>Notional</label>
              <input type="number" value={form.notional} onChange={e => setForm({...form, notional:+e.target.value})}/></div>
            <div className="form-field"><label>Rate</label>
              <input type="number" step="0.0001" value={form.rate} onChange={e => setForm({...form, rate:+e.target.value})}/></div>
            <div className="form-field"><label>Brokerage (AED)</label>
              <input type="number" value={form.brokerage_aed} onChange={e => setForm({...form, brokerage_aed:+e.target.value})}/></div>
            <div className="form-field full"><label>Debit Account</label>
              <select>{corp?.accounts.map(a => <option key={a.id}>{a.bank_name} · {a.currency}</option>)}</select></div>
          </div>
          <div className="divider"></div>
          <div className="row-between small mb-s"><span className="muted">Indicative rate</span><b>{form.rate}</b></div>
          <div className="row-between small mb-s"><span className="muted">AED equivalent</span><b>{aed(form.notional * form.rate)}</b></div>
          <div className="row-between small mb-s"><span className="muted">Brokerage</span><b>{aed(form.brokerage_aed)}</b></div>
          <button className="btn btn-solid mt-m" style={{ width:"100%" }} onClick={execute}>Execute Trade →</button>
          <div className="hint mt-s">Rate valid for 30 seconds · Deal goes to checker queue.</div>
        </div>

        <div className="card">
          <h3>Live Rate Board</h3>
          <p className="card-sub">Mid-market rates refreshed every 15s · sourced from 4 liquidity providers.</p>
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Pair</th><th className="num">Bid</th><th className="num">Mid</th><th className="num">Ask</th><th>Provider</th><th></th></tr></thead>
              <tbody>
                {rates.map(r => (
                  <tr key={r.pair}>
                    <td><b>{r.pair}</b></td>
                    <td className="num">{(+r.bid).toFixed(4)}</td>
                    <td className="num">{(+r.mid).toFixed(4)}</td>
                    <td className="num">{(+r.ask).toFixed(4)}</td>
                    <td>{r.provider || "—"}</td>
                    <td className="flex gap-s">
                      <button className="btn btn-outline btn-sm" onClick={() => pickRate(r, "Buy")}>Buy</button>
                      <button className="btn btn-outline btn-sm" onClick={() => pickRate(r, "Sell")}>Sell</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Open FX Deals &amp; Positions</h3>
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Deal Ref</th><th>Type</th><th>Pair</th><th>Side</th><th className="num">Notional</th><th className="num">Rate</th><th className="num">Settlement</th><th>Status</th><th>Trader</th></tr></thead>
            <tbody>
              {deals.map(d => (
                <tr key={d.id}>
                  <td className="mono">{d.deal_ref}</td>
                  <td>{d.tenor}</td>
                  <td><b>{d.pair}</b></td>
                  <td>
                    <span className={"badge " + (d.side === "Buy" ? "badge-green" : "badge-red")}>{d.side}</span>
                  </td>
                  <td className="num">{fmt(d.notional)}</td>
                  <td className="num">{(+d.rate).toFixed(4)}</td>
                  <td className="mono">{d.settlement_date?.slice(0,10)}</td>
                  <td><Badge status={d.status} /></td>
                  <td>{d.maker_name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
