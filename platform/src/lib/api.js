const BASE = "/api";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export const api = {
  status: () => request("/status"),
  tickets: () => request("/tickets"),
  clients: () => request("/clients"),
  products: () => request("/products"),
  billingLog: () => request("/billing-log"),
  logs: () => request("/logs"),
  prompts: () => request("/prompts"),
  savePrompt: (body) => request("/prompts", { method: "POST", body: JSON.stringify(body) }),
  agents: () => request("/agents"),
  saveAgent: (body) => request("/agents", { method: "POST", body: JSON.stringify(body) }),
  integrations: () => request("/integrations"),
  connectIntegration: (provider, body) =>
    request(`/integrations/${provider}/connect`, { method: "POST", body: JSON.stringify(body) }),
  arbitrage: () => request("/arbitrage"),
  executeArb: (body) => request("/arbitrage/execute", { method: "POST", body: JSON.stringify(body) }),
  engineStart: () => request("/engine/start", { method: "POST" }),
  engineStop: () => request("/engine/stop", { method: "POST" }),
};
