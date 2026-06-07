import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function Tools() {
  const [tools, setTools] = useState([]);
  const [msg, setMsg] = useState("");
  const [deployName, setDeployName] = useState("");
  const [deployNiche, setDeployNiche] = useState("");

  useEffect(() => {
    api.tools().then((r) => setTools(r.tools || [])).catch(() => {});
  }, []);

  const run = async (id) => {
    setMsg(`Running ${id}…`);
    try {
      const r = await api.runTool(id);
      setMsg(r.message || r.ok ? `${id} OK` : r.error || "Done");
    } catch (e) {
      setMsg(e.message);
    }
  };

  const deploy = async () => {
    if (!deployName && !deployNiche) return;
    setMsg("Queuing deploy…");
    const r = await api.deploy({ name: deployName, niche: deployNiche });
    setMsg(`Deploy queued: ${r.ticket?.id || "ok"}`);
  };

  const byCategory = tools.reduce((acc, t) => {
    (acc[t.category] = acc[t.category] || []).push(t);
    return acc;
  }, {});

  return (
    <>
      <h1 className="page-title">TOOLS & SETUP</h1>
      {msg && <p style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}

      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="card-label">Quick Deploy</div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <input className="input" style={{ flex: 1, minWidth: 140 }} placeholder="Store name" value={deployName} onChange={(e) => setDeployName(e.target.value)} />
          <input className="input" style={{ flex: 1, minWidth: 140 }} placeholder="Niche" value={deployNiche} onChange={(e) => setDeployNiche(e.target.value)} />
          <button className="btn primary" onClick={deploy}>Deploy Store</button>
        </div>
      </div>

      {Object.entries(byCategory).map(([cat, items]) => (
        <div key={cat} className="card" style={{ marginBottom: "1rem" }}>
          <div className="card-label">{cat.toUpperCase()}</div>
          <div className="grid grid-2">
            {items.map((t) => (
              <div key={t.id} className="integration-card" style={{ marginBottom: 0 }}>
                <strong style={{ fontFamily: "var(--font-mono)", color: "var(--lime)" }}>{t.name}</strong>
                <p style={{ fontSize: "0.75rem", color: "var(--muted)", margin: "0.5rem 0" }}>{t.description}</p>
                <button className="btn" onClick={() => run(t.id)}>Run</button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
