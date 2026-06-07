import { useEffect, useState } from "react";
import { api } from "../lib/api";
import CandleChart from "../components/CandleChart";

const TYPES = ["all", "crypto", "retail", "marketplace", "niche"];

export default function Arbitrage() {
  const [data, setData] = useState({ opportunities: [], mode: "dry-run", categories: {} });
  const [filter, setFilter] = useState("all");
  const [msg, setMsg] = useState("");

  const load = () => api.arbitrage().then(setData).catch(() => {});

  useEffect(() => { load(); const t = setInterval(load, 12000); return () => clearInterval(t); }, []);

  const rescan = async () => {
    setMsg("Scanning all channels…");
    const r = await api.scanArbitrage(0.3);
    setData(r);
    setMsg(`Found ${r.total} opportunities (${r.hot} hot)`);
  };

  const execute = async (opp) => {
    setMsg("Executing…");
    try {
      const r = await api.executeArb({ opportunityId: opp.id, pair: opp.pair, type: opp.type });
      setMsg(r.message || "Executed");
      if (opp.type === "retail" && opp.roi >= 50) {
        await api.deploy({ name: opp.pair, niche: opp.niche });
        setMsg((m) => m + " + deploy queued");
      }
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  const opps = (data.opportunities || []).filter((o) => filter === "all" || o.type === filter);
  const chartData = opps.slice(0, 32).map((o) => ({
    up: o.roi > 0,
    h: Math.min(95, 20 + o.roi * 5),
    label: o.pair,
  }));

  const signalBadge = (s) =>
    s === "hot" ? "live" : s === "warm" ? "sim" : "";

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h1 className="page-title" style={{ margin: 0 }}>UNIVERSAL ARBITRAGE</h1>
        <button className="btn primary" onClick={rescan}>Scan Everything</button>
      </div>

      <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
        {Object.entries(data.categories || {}).map(([k, v]) => (
          <div key={k} className="card">
            <div className="card-label">{k}</div>
            <div className="card-value cyan">{v}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
        {TYPES.map((t) => (
          <button key={t} className={`btn ${filter === t ? "primary" : ""}`} onClick={() => setFilter(t)}>
            {t}
          </button>
        ))}
      </div>

      {msg && <p style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}

      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="card-label">Opportunity Chart — {data.mode?.toUpperCase()}</div>
        <CandleChart data={chartData} />
      </div>

      <table>
        <thead>
          <tr><th>Type</th><th>Pair</th><th>Buy</th><th>Sell</th><th>ROI %</th><th>Signal</th><th>Action</th></tr>
        </thead>
        <tbody>
          {opps.map((o) => (
            <tr key={o.id}>
              <td style={{ color: "var(--cyan)" }}>{o.type}</td>
              <td style={{ color: "var(--lime)" }}>{o.pair}</td>
              <td>{o.buy}</td>
              <td>{o.sell}</td>
              <td style={{ color: o.roi > 1 ? "var(--lime)" : "var(--orange)" }}>{o.roi?.toFixed?.(2) ?? o.roi}%</td>
              <td><span className={`badge ${signalBadge(o.signal)}`}>{o.signal || "—"}</span></td>
              <td><button className="btn" onClick={() => execute(o)}>Execute</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
