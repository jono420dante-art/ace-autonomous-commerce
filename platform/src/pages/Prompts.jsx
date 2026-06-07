import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function Prompts() {
  const [prompts, setPrompts] = useState([]);
  const [agentId, setAgentId] = useState("product-research");
  const [content, setContent] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.prompts().then(setPrompts).catch(() => {});
  }, []);

  const save = async () => {
    try {
      await api.savePrompt({ agentId, content, updatedAt: new Date().toISOString() });
      setMsg("Prompt injected — active next tick");
      setContent("");
      api.prompts().then(setPrompts);
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (
    <>
      <h1 className="page-title">PROMPT INJECTION</h1>
      <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: "1rem" }}>
        Override agent behavior at runtime. Prompts merge into the agent loop context.
      </p>
      {msg && <p style={{ color: "var(--lime)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}
      <div className="grid grid-2">
        <div>
          <label className="card-label">Target Agent</label>
          <select className="input" value={agentId} onChange={(e) => setAgentId(e.target.value)} style={{ marginBottom: "0.75rem" }}>
            <option value="product-research">product-research</option>
            <option value="store-deployment">store-deployment</option>
            <option value="billing-arbitrage">billing-arbitrage</option>
            <option value="self-maintain">self-maintain</option>
          </select>
          <label className="card-label">Injection Payload</label>
          <textarea
            className="textarea"
            placeholder="e.g. Prioritize vape accessories ROI > 60%. Skip crypto below 0.5%."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <button className="btn primary" style={{ marginTop: "0.75rem" }} onClick={save}>
            Inject Prompt
          </button>
        </div>
        <div className="card">
          <div className="card-label">Active Injections</div>
          <div className="terminal-log" style={{ maxHeight: 320 }}>
            {prompts.length === 0 && <div className="warn">No injections yet</div>}
            {prompts.map((p, i) => (
              <div key={i}>
                <span style={{ color: "var(--cyan)" }}>[{p.agentId}]</span> {p.content?.slice(0, 120)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
