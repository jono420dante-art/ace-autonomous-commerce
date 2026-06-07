import { useEffect, useState } from "react";
import { api } from "../lib/api";

const PROVIDERS = [
  { id: "shopify", name: "Shopify", fields: ["SHOPIFY_STORE_URL", "SHOPIFY_ACCESS_TOKEN"] },
  { id: "etsy", name: "Etsy", fields: ["ETSY_API_KEY", "ETSY_SHOP_ID"] },
  { id: "whop", name: "Whop.com", fields: ["WHOP_API_KEY", "WHOP_COMPANY_ID"] },
  { id: "arbitrage", name: "Arbitrage Gateway", fields: ["CRYPTO_ARB_AUTO_EXECUTE"] },
];

export default function Integrations() {
  const [integrations, setIntegrations] = useState({});
  const [form, setForm] = useState({});
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api.integrations().then(setIntegrations).catch(() => {});
  }, []);

  const connect = async (id) => {
    try {
      const r = await api.connectIntegration(id, form[id] || {});
      setMsg(`${id}: ${r.message || "connected"}`);
      api.integrations().then(setIntegrations);
    } catch (e) {
      setMsg(e.message);
    }
  };

  const syncOne = async (id) => {
    setMsg(`Syncing ${id}…`);
    const r = await api.syncProvider(id);
    setMsg(r.message || `${id} synced`);
    api.integrations().then(setIntegrations);
  };

  const syncAll = async () => {
    setMsg("Full sync + merge…");
    const r = await api.syncAll();
    setMsg(`Merged ${r.channels?.length} channels into portfolio`);
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <h1 className="page-title" style={{ margin: 0 }}>MARKETPLACE GATEWAY</h1>
        <button className="btn primary" onClick={syncAll}>Sync All + Merge Portfolio</button>
      </div>
      <p style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: "1.25rem" }}>
        Connect Shopify, Etsy, Whop, and arbitrage. Live keys in .env + ACE_MODE=live for real data.
      </p>
      {msg && <p style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: "0.75rem", marginBottom: "1rem" }}>{msg}</p>}
      <div className="grid grid-2">
        {PROVIDERS.map((p) => {
          const st = integrations[p.id] || {};
          return (
            <div key={p.id} className={`integration-card ${st.connected ? "connected" : ""}`}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.75rem" }}>
                <strong style={{ fontFamily: "var(--font-mono)" }}>{p.name}</strong>
                <span className={`badge ${st.mode === "live" ? "live" : "sim"}`}>
                  {st.connected ? (st.mode || "sim").toUpperCase() : "DISCONNECTED"}
                </span>
              </div>
              {p.fields.map((f) => (
                <input
                  key={f}
                  className="input"
                  style={{ marginBottom: "0.5rem" }}
                  placeholder={f}
                  value={form[p.id]?.[f] || ""}
                  onChange={(e) =>
                    setForm({ ...form, [p.id]: { ...form[p.id], [f]: e.target.value } })
                  }
                />
              ))}
              <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem" }}>
                <button className="btn primary" onClick={() => connect(p.id)}>Connect</button>
                <button className="btn" onClick={() => syncOne(p.id)}>Sync</button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
