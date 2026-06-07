import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function AgentBuilder() {
  const [agents, setAgents] = useState([]);
  const [id, setId] = useState("custom-agent");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState(`// ACE custom agent hook\nexport async function run(ctx) {\n  const { ticket, data } = ctx;\n  return { ok: true, action: ticket.action };\n}\n`);
  const [prompt, setPrompt] = useState("You are an ACE commerce agent. Optimize listings and automate fulfillment.");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.agents().then(setAgents).catch(() => {});
  }, []);

  const save = async () => {
    try {
      await api.saveAgent({ id, description, code, prompt, enabled: true });
      setMsg("Agent saved — queued for next heartbeat");
      api.agents().then(setAgents);
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (
    <>
      <h1 className="page-title">AGENT BUILDER</h1>
      <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: "1rem" }}>
        Define agents with code hooks and system prompts. Injected into the agent loop on save.
      </p>
      {msg && <p style={{ color: "var(--lime)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}
      <div className="grid grid-2">
        <div>
          <label className="card-label">Agent ID</label>
          <input className="input" value={id} onChange={(e) => setId(e.target.value)} style={{ marginBottom: "0.75rem" }} />
          <label className="card-label">Description</label>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} style={{ marginBottom: "0.75rem" }} />
          <label className="card-label">System Prompt</label>
          <textarea className="textarea" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        </div>
        <div>
          <label className="card-label">Code Injection</label>
          <textarea className="textarea" style={{ minHeight: 280 }} value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn primary" style={{ marginTop: "0.75rem" }} onClick={save}>
            Deploy Agent
          </button>
        </div>
      </div>
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card-label">Registered Agents ({agents.length})</div>
        <table>
          <thead><tr><th>ID</th><th>Description</th><th>Enabled</th></tr></thead>
          <tbody>
            {agents.map((a) => (
              <tr key={a.id}>
                <td style={{ color: "var(--cyan)" }}>{a.id}</td>
                <td>{a.description || "—"}</td>
                <td>{a.enabled !== false ? "✓" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
