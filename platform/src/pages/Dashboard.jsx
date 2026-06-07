import { useEffect, useState } from "react";
import { api } from "../lib/api";
import StatCard from "../components/StatCard";
import CandleChart from "../components/CandleChart";
import LogStream from "../components/LogStream";

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [logs, setLogs] = useState([]);
  const [arb, setArb] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, l, a] = await Promise.all([api.status(), api.logs(), api.arbitrage()]);
        setStatus(s);
        setLogs(l.lines || []);
        setArb(a.opportunities || []);
      } catch {
        setStatus({ mode: "offline", running: false });
      }
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  const chartData = arb.map((o) => ({
    up: (o.roi || 0) > 0,
    h: Math.min(95, 30 + (o.roi || 0) * 8),
    label: o.pair || o.asset,
  }));

  return (
    <>
      <h1 className="page-title">COMMAND CENTER</h1>
      <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
        <StatCard label="Engine" value={status?.running ? "LIVE" : "IDLE"} color={status?.running ? "lime" : "orange"} />
        <StatCard label="Mode" value={(status?.mode || "dry-run").toUpperCase()} color="cyan" />
        <StatCard label="Tick" value={status?.tick ?? "—"} />
        <StatCard label="Agents" value={status?.agents?.length ?? 4} color="cyan" />
      </div>
      <div className="grid grid-2">
        <div className="card">
          <div className="card-label">Arbitrage Feed</div>
          <CandleChart data={chartData} />
        </div>
        <div className="card">
          <div className="card-label">Live Terminal</div>
          <LogStream lines={logs.slice(-20)} />
        </div>
      </div>
    </>
  );
}
