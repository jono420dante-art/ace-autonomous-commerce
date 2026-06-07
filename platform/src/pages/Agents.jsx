import { useEffect, useState } from "react";
import { api } from "../lib/api";

const AGENT_META = {
  "product-research": { desc: "CoinGecko gainers, Walmart→Amazon ROI, cross-exchange BTC arb" },
  "store-deployment": { desc: "Template copy, Supabase, Vercel, Stripe provisioning" },
  "billing-arbitrage": { desc: "Invoices, store pause, crypto arb ROI>1%" },
  "self-maintain": { desc: "npm test, AI fix queue, pm2 health, log analysis" },
};

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    api.agents().then(setAgents).catch(() => {});
    api.status().then(setStatus).catch(() => {});
  }, []);

  return (
    <>
      <h1 className="page-title">AGENT FLEET</h1>
      <div className="grid grid-2">
        {(agents.length ? agents : Object.keys(AGENT_META).map((id) => ({ id, enabled: true }))).map((a) => (
          <div key={a.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
              <strong style={{ fontFamily: "var(--font-mono)", color: "var(--lime)" }}>{a.id}</strong>
              <span className={`badge ${status?.running ? "live" : "sim"}`}>
                {status?.running ? "ACTIVE" : "STANDBY"}
              </span>
            </div>
            <p style={{ fontSize: "0.8rem", color: "var(--muted)", marginBottom: "0.75rem" }}>
              {a.description || AGENT_META[a.id]?.desc}
            </p>
            {a.prompt && (
              <pre style={{ fontSize: "0.7rem", color: "var(--cyan)", overflow: "auto", maxHeight: 80 }}>
                {a.prompt.slice(0, 200)}…
              </pre>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
