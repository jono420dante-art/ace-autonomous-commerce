import { useEffect, useState } from "react";
import { api } from "../lib/api";
import StatCard from "../components/StatCard";
import CandleChart from "../components/CandleChart";

export default function Portfolio() {
  const [portfolio, setPortfolio] = useState(null);
  const [msg, setMsg] = useState("");

  const load = () => api.portfolio().then(setPortfolio).catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const syncAll = async () => {
    setMsg("Syncing all channels…");
    try {
      const r = await api.syncAll();
      setMsg(`Merged ${r.channels?.length || 0} channels`);
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  if (!portfolio) return <h1 className="page-title">PORTFOLIO — loading…</h1>;

  const s = portfolio.summary || {};
  const chart = portfolio.arbitrage?.opportunities?.slice(0, 24).map((o) => ({
    up: o.roi > 0,
    h: Math.min(95, 20 + o.roi * 4),
    label: o.pair,
  })) || [];

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h1 className="page-title" style={{ margin: 0 }}>BUSINESS PORTFOLIO</h1>
        <button className="btn primary" onClick={syncAll}>Sync + Merge All</button>
      </div>
      {msg && <p style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}

      <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
        <StatCard label="Stores" value={s.stores ?? 0} color="lime" />
        <StatCard label="MRR" value={`R${(s.mrr || 0).toLocaleString()}`} color="cyan" />
        <StatCard label="Channels" value={s.channels ?? 0} />
        <StatCard label="Hot Signals" value={s.hotSignals ?? 0} color="orange" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: "1rem" }}>
        <div className="card">
          <div className="card-label">Channel Gateway</div>
          <table>
            <thead><tr><th>Channel</th><th>Mode</th><th>Metrics</th></tr></thead>
            <tbody>
              {Object.entries(portfolio.channels || {}).map(([id, ch]) => (
                <tr key={id}>
                  <td style={{ color: "var(--lime)" }}>{ch.name || id}</td>
                  <td><span className={`badge ${ch.simulated ? "sim" : "live"}`}>{ch.mode || "sim"}</span></td>
                  <td style={{ fontSize: "0.75rem" }}>
                    {ch.products != null && `${ch.products} products `}
                    {ch.orders != null && `${ch.orders} orders `}
                    {ch.members != null && `${ch.members} members `}
                    {ch.mrr != null && `MRR R${(ch.mrr / 100).toFixed(0)}`}
                    {ch.revenue != null && `$${ch.revenue}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-label">Arbitrage Pulse</div>
          <CandleChart data={chart} />
        </div>
      </div>

      <div className="card">
        <div className="card-label">Deployed Stores</div>
        <table>
          <thead><tr><th>Store</th><th>Niche</th><th>Status</th><th>URL</th></tr></thead>
          <tbody>
            {(portfolio.stores || []).map((st, i) => (
              <tr key={i}>
                <td style={{ color: "var(--cyan)" }}>{st.name}</td>
                <td>{st.niche}</td>
                <td>{st.status}</td>
                <td style={{ fontSize: "0.7rem" }}>{st.url || "—"}</td>
              </tr>
            ))}
            {!portfolio.stores?.length && (
              <tr><td colSpan={4} style={{ color: "var(--muted)" }}>No stores — run Research or Deploy</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
