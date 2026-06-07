import { useEffect, useState } from "react";
import { api, subscribeFeed } from "../lib/api";
import StatCard from "../components/StatCard";
import CandleChart from "../components/CandleChart";
import LogStream from "../components/LogStream";

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [feed, setFeed] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, l, t] = await Promise.all([api.status(), api.logs(), api.tasks()]);
        setStatus(s);
        setLogs(l.lines || []);
        setTasks((t.tasks || []).slice(0, 5));
      } catch {
        setStatus({ mode: "offline", running: false });
      }
    };
    load();
    const unsub = subscribeFeed(setFeed, () => api.feed().then(setFeed));
    const t = setInterval(load, 10000);
    return () => { clearInterval(t); unsub(); };
  }, []);

  const chartData = feed?.chart || [];
  const signals = feed?.signals || [];
  const pf = feed?.portfolio || {};

  return (
    <>
      <h1 className="page-title">COMMAND CENTER</h1>
      <div className="grid grid-4" style={{ marginBottom: "1rem" }}>
        <StatCard label="Engine" value={status?.running ? "LIVE" : "IDLE"} color={status?.running ? "lime" : "orange"} />
        <StatCard label="Mode" value={(status?.mode || feed?.mode || "dry-run").toUpperCase()} color="cyan" />
        <StatCard label="BTC Spread" value={feed?.btc?.spread != null ? `${feed.btc.spread.toFixed(2)}%` : "—"} color="lime" />
        <StatCard label="Portfolio MRR" value={pf.mrr ? `R${pf.mrr.toLocaleString()}` : "—"} color="cyan" />
      </div>

      <div className="grid grid-3" style={{ marginBottom: "1rem" }}>
        <div className="card" style={{ gridColumn: "span 2" }}>
          <div className="card-label">Live Market Feed {feed?.at && <span style={{ color: "var(--muted)" }}>· {new Date(feed.at).toLocaleTimeString()}</span>}</div>
          <CandleChart data={chartData} />
          <div style={{ display: "flex", gap: "1rem", marginTop: "0.75rem", flexWrap: "wrap" }}>
            {(feed?.markets || []).slice(0, 6).map((m) => (
              <span key={m.id} style={{ fontFamily: "var(--font-mono)", fontSize: "0.7rem", color: m.change24h >= 0 ? "var(--lime)" : "var(--orange)" }}>
                {m.symbol?.toUpperCase()} ${m.price?.toLocaleString()} ({m.change24h?.toFixed(1)}%)
              </span>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-label">Hot Signals</div>
          <div className="terminal-log" style={{ maxHeight: 180 }}>
            {signals.length === 0 && <div className="warn">Scanning arbitrage…</div>}
            {signals.map((s) => (
              <div key={s.id}>
                <span style={{ color: "var(--cyan)" }}>[{s.type}]</span> {s.pair} — {s.roi?.toFixed?.(1) ?? s.roi}%
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-label">Pending Tasks</div>
          <table>
            <thead><tr><th>Task</th><th>Status</th></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id}>
                  <td style={{ color: "var(--lime)", fontSize: "0.75rem" }}>{t.title}</td>
                  <td style={{ fontSize: "0.75rem" }}>{t.status}</td>
                </tr>
              ))}
              {!tasks.length && <tr><td colSpan={2} style={{ color: "var(--muted)" }}>No tasks queued</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-label">Live Terminal</div>
          <LogStream lines={logs.slice(-20)} />
        </div>
      </div>
    </>
  );
}
