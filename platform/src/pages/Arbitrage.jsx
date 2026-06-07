import { useEffect, useState } from "react";
import { api } from "../lib/api";
import CandleChart from "../components/CandleChart";

export default function Arbitrage() {
  const [data, setData] = useState({ opportunities: [], mode: "dry-run" });
  const [msg, setMsg] = useState("");

  const load = () => api.arbitrage().then(setData).catch(() => {});

  useEffect(() => { load(); }, []);

  const execute = async (opp) => {
    setMsg("Executing (simulated)…");
    try {
      const r = await api.executeArb({ opportunityId: opp.id, pair: opp.pair });
      setMsg(r.message || "Executed");
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  const chartData = (data.opportunities || []).map((o) => ({
    up: o.roi > 0,
    h: Math.min(95, 25 + o.roi * 10),
    label: o.pair,
  }));

  return (
    <>
      <h1 className="page-title">ARBITRAGE ENGINE</h1>
      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="card-label">Price Action — {data.mode?.toUpperCase()}</div>
        <CandleChart data={chartData} />
      </div>
      {msg && <p style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}
      <table>
        <thead>
          <tr><th>Pair</th><th>Buy</th><th>Sell</th><th>ROI %</th><th>Action</th></tr>
        </thead>
        <tbody>
          {(data.opportunities || []).map((o) => (
            <tr key={o.id || o.pair}>
              <td style={{ color: "var(--lime)" }}>{o.pair}</td>
              <td>{o.buyExchange || o.buy}</td>
              <td>{o.sellExchange || o.sell}</td>
              <td style={{ color: o.roi > 1 ? "var(--lime)" : "var(--orange)" }}>{o.roi?.toFixed?.(2) ?? o.roi}%</td>
              <td>
                <button className="btn" onClick={() => execute(o)}>Execute</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
