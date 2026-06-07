import { useEffect, useState } from "react";
import { api } from "../lib/api";
import LogStream from "../components/LogStream";

export default function Engine() {
  const [status, setStatus] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [logs, setLogs] = useState([]);
  const [msg, setMsg] = useState("");

  const refresh = async () => {
    try {
      const [s, t, l] = await Promise.all([api.status(), api.tickets(), api.logs()]);
      setStatus(s);
      setTickets(t.tickets || t || []);
      setLogs(l.lines || []);
    } catch {
      setStatus({ running: false });
    }
  };

  useEffect(() => {
    refresh();
    const iv = setInterval(refresh, 4000);
    return () => clearInterval(iv);
  }, []);

  const start = async () => {
    setMsg("Starting engine…");
    await api.engineStart();
    setMsg("Engine started");
    refresh();
  };

  const stop = async () => {
    setMsg("Stopping engine…");
    await api.engineStop();
    setMsg("Engine stopped");
    refresh();
  };

  return (
    <>
      <h1 className="page-title">ENGINE CONTROL</h1>
      <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.25rem" }}>
        <button className="btn primary" onClick={start}>Start Loop</button>
        <button className="btn danger" onClick={stop}>Stop Loop</button>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem", color: "var(--cyan)", alignSelf: "center" }}>
          {msg || (status?.running ? "RUNNING" : "STOPPED")} · tick {status?.tick ?? 0}
        </span>
      </div>
      <div className="grid grid-2">
        <div className="card">
          <div className="card-label">Ticket Queue</div>
          <table>
            <thead><tr><th>Action</th><th>Status</th><th>Agent</th></tr></thead>
            <tbody>
              {(Array.isArray(tickets) ? tickets : []).slice(0, 12).map((t, i) => (
                <tr key={i}>
                  <td style={{ color: "var(--lime)" }}>{t.action}</td>
                  <td>{t.status}</td>
                  <td>{t.agent || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-label">Agent Actions Log</div>
          <LogStream lines={logs.slice(-25)} />
        </div>
      </div>
    </>
  );
}
