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
  syncProvider: (provider) =>
    request(`/integrations/${provider}/sync`, { method: "POST", body: "{}" }),
  syncAll: () => request("/sync-all", { method: "POST" }),
  portfolio: () => request("/portfolio"),
  feed: () => request("/feed"),
  arbitrage: () => request("/arbitrage"),
  scanArbitrage: (minRoi) => request(`/arbitrage/scan?minRoi=${minRoi || 0.5}`),
  executeArb: (body) => request("/arbitrage/execute", { method: "POST", body: JSON.stringify(body) }),
  tasks: () => request("/tasks"),
  createTask: (body) => request("/tasks", { method: "POST", body: JSON.stringify(body) }),
  generateTasks: () => request("/tasks/generate", { method: "POST" }),
  runTask: (id) => request(`/tasks/${id}/run`, { method: "POST" }),
  tools: () => request("/tools"),
  runTool: (id, body = {}) => request(`/tools/${id}/run`, { method: "POST", body: JSON.stringify(body) }),
  deploy: (body) => request("/deploy", { method: "POST", body: JSON.stringify(body) }),
  engineStart: () => request("/engine/start", { method: "POST" }),
  engineStop: () => request("/engine/stop", { method: "POST" }),
};

export function subscribeFeed(onData, onError) {
  const es = new EventSource(`${BASE}/feed/stream`);
  es.onmessage = (e) => {
    try {
      onData(JSON.parse(e.data));
    } catch (err) {
      onError?.(err);
    }
  };
  es.onerror = (err) => onError?.(err);
  return () => es.close();
}
