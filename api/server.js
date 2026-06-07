import express from "express";
import cors from "cors";
import { readFile, writeFile, appendFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createSystem, agentLoop } from "../agent-core/index.js";
import { processTicket } from "../agent-core/ticket-system.js";
import * as gateway from "../integrations/marketplace-gateway.js";
import { getPortfolio, syncAndMerge } from "../integrations/portfolio-hub.js";
import { snapshot as feedSnapshot } from "../integrations/live-feed.js";
import { scanAll } from "../integrations/universal-arbitrage.js";
import { listTools, runTool } from "../integrations/tools-registry.js";
import * as tasks from "../integrations/task-queue.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DATA = (f) => join(ROOT, "data", f);
const PROMPTS = (f) => join(ROOT, "cursor-prompts", f);

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

async function readJson(path, fallback = []) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2), "utf8");
}

/* ── Status & data ─────────────────────────────────────────────────────── */

const BUILTIN_AGENTS = [
  "product-research",
  "store-deployment",
  "billing-arbitrage",
  "self-maintain",
];

app.get("/api/status", async (_req, res) => {
  const { engine, ctx } = await agentLoop.boot();
  res.json({
    mode: ctx.config.mode,
    running: Boolean(engine?.isRunning),
    tick: engine?.tickCount ?? 0,
    agents: BUILTIN_AGENTS,
    tickets: ctx.tickets.stats(),
    counters: (await readJson(DATA("state.json"), { counters: {} })).counters,
  });
});

app.get("/api/tickets", async (_req, res) => {
  const { ctx } = await agentLoop.boot();
  const tickets = ctx.tickets.all().map((t) => ({
    id: t.id,
    action: t.action || t.kind,
    status: t.status,
    agent: t.claimedBy || null,
  }));
  res.json({ tickets });
});

app.get("/api/clients", async (_req, res) => {
  res.json(await readJson(DATA("clients.json")));
});

app.get("/api/products", async (_req, res) => {
  res.json(await readJson(DATA("products.json"), {}));
});

app.get("/api/billing-log", async (_req, res) => {
  res.json(await readJson(DATA("billing-log.json")));
});

app.get("/api/logs", async (_req, res) => {
  try {
    const raw = await readFile(DATA("logs/agent-actions.log"), "utf8");
    res.json({ lines: raw.split(/\r?\n/).filter(Boolean).slice(-200) });
  } catch {
    res.json({ lines: [] });
  }
});

app.get("/api/prompts", async (_req, res) => {
  const injections = await readJson(DATA("prompt-injections.json"), []);
  const files = [
    "generate-store.prompt",
    "fix-broken-code.prompt",
    "find-arb-opportunity.prompt",
    "create-niche-research.prompt",
  ];
  for (const n of files) {
    try {
      const content = await readFile(PROMPTS(n), "utf8");
      if (content.trim()) {
        injections.push({ agentId: n.replace(".prompt", ""), content, source: "file" });
      }
    } catch {
      /* optional prompt files */
    }
  }
  res.json(injections);
});

/* ── Actions ───────────────────────────────────────────────────────────── */

app.post("/api/tickets", async (req, res) => {
  await agentLoop.boot();
  const ticket = processTicket("create", req.body);
  res.json(ticket);
});

app.post("/api/engine/start", async (_req, res) => {
  await agentLoop.start();
  res.json({ ok: true, running: true });
});

app.post("/api/engine/stop", async (_req, res) => {
  await agentLoop.stop();
  res.json({ ok: true, running: false });
});

app.post("/api/prompts", async (req, res) => {
  const { agentId, content } = req.body;
  const injections = await readJson(DATA("prompt-injections.json"), []);
  injections.push({
    agentId,
    content,
    updatedAt: req.body.updatedAt || new Date().toISOString(),
    source: "injection",
  });
  await writeJson(DATA("prompt-injections.json"), injections);
  await mkdir(join(ROOT, "cursor-prompts"), { recursive: true });
  await writeFile(PROMPTS(`${agentId}.prompt`), content ?? "", "utf8");
  res.json({ ok: true, agentId });
});

app.post("/api/prompts/:name", async (req, res) => {
  const name = req.params.name.endsWith(".prompt") ? req.params.name : `${req.params.name}.prompt`;
  await mkdir(join(ROOT, "cursor-prompts"), { recursive: true });
  await writeFile(PROMPTS(name), req.body.content ?? "", "utf8");
  res.json({ ok: true, name });
});

app.get("/api/agents", async (_req, res) => {
  const custom = await readJson(DATA("custom-agents.json"), []);
  const builtins = BUILTIN_AGENTS.map((id) => ({
    id,
    enabled: true,
    description: null,
    builtin: true,
  }));
  res.json([...builtins, ...custom]);
});

app.post("/api/agents", async (req, res) => {
  await agentLoop.boot();
  const agents = await readJson(DATA("custom-agents.json"), []);
  const agent = {
    id: req.body.id || `agent-${Date.now()}`,
    createdAt: new Date().toISOString(),
    description: req.body.description || "",
    code: req.body.code || "",
    prompt: req.body.prompt || req.body.systemPrompt || "",
    enabled: req.body.enabled !== false,
  };
  const idx = agents.findIndex((a) => a.id === agent.id);
  if (idx >= 0) agents[idx] = { ...agents[idx], ...agent };
  else agents.push(agent);
  await writeJson(DATA("custom-agents.json"), agents);
  processTicket("create", {
    kind: "research:niche",
    priority: "normal",
    payload: { customAgent: agent.id, prompt: agent.prompt },
  });
  res.json(agent);
});

app.get("/api/agents/custom", async (_req, res) => {
  res.json(await readJson(DATA("custom-agents.json"), []));
});

app.post("/api/agents/custom", async (req, res) => {
  const agents = await readJson(DATA("custom-agents.json"), []);
  const agent = { id: `agent-${Date.now()}`, createdAt: new Date().toISOString(), ...req.body };
  agents.push(agent);
  await writeJson(DATA("custom-agents.json"), agents);
  res.json(agent);
});

/* ── Marketplace gateway ───────────────────────────────────────────────── */

app.get("/api/integrations", (_req, res) => {
  const out = {};
  for (const p of gateway.listProviders()) {
    out[p.id] = { connected: p.connected, mode: p.mode === "dry-run" ? "sim" : p.mode, name: p.name };
  }
  res.json(out);
});

app.get("/api/integrations/:provider/status", async (req, res) => {
  res.json(await gateway.getStatus(req.params.provider));
});

app.post("/api/integrations/:provider/connect", async (req, res) => {
  res.json(await gateway.connect(req.params.provider, req.body));
});

app.post("/api/integrations/:provider/sync", async (req, res) => {
  const result = await gateway.sync(req.params.provider, req.body);
  await appendFile(
    DATA("logs/agent-actions.log"),
    `${new Date().toISOString()} [INFO] (gateway) Synced ${req.params.provider}\n`,
  );
  await syncAndMerge().catch(() => {});
  res.json(result);
});

app.post("/api/sync-all", async (_req, res) => {
  const portfolio = await syncAndMerge();
  await appendFile(
    DATA("logs/agent-actions.log"),
    `${new Date().toISOString()} [INFO] (gateway) Full portfolio sync+merge\n`,
  );
  res.json({ ok: true, summary: portfolio.summary, channels: Object.keys(portfolio.channels) });
});

/* ── Portfolio hub ─────────────────────────────────────────────────────── */

app.get("/api/portfolio", async (_req, res) => {
  res.json(await getPortfolio());
});

/* ── Live feed (SSE + snapshot) ────────────────────────────────────────── */

app.get("/api/feed", async (_req, res) => {
  res.json(await feedSnapshot());
});

app.get("/api/feed/stream", async (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const push = async () => {
    try {
      const data = await feedSnapshot();
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch {
      res.write(`data: ${JSON.stringify({ error: "feed error", at: new Date().toISOString() })}\n\n`);
    }
  };

  await push();
  const iv = setInterval(push, Number(process.env.ACE_FEED_MS) || 8000);
  req.on("close", () => clearInterval(iv));
});

/* ── Tasks & tools ─────────────────────────────────────────────────────── */

app.get("/api/tasks", async (_req, res) => {
  res.json({ tasks: await tasks.listTasks() });
});

app.post("/api/tasks", async (req, res) => {
  const task = await tasks.createTask(req.body);
  res.json(task);
});

app.post("/api/tasks/generate", async (_req, res) => {
  res.json(await tasks.generateTasksFromSignals());
});

app.post("/api/tasks/:id/run", async (req, res) => {
  res.json(await tasks.runTask(req.params.id));
});

app.get("/api/tools", (_req, res) => {
  res.json({ tools: listTools() });
});

app.post("/api/tools/:id/run", async (req, res) => {
  await agentLoop.boot();
  res.json(await runTool(req.params.id, req.body));
});

app.post("/api/deploy", async (req, res) => {
  await agentLoop.boot();
  const { name, niche } = req.body;
  const ticket = processTicket("create", {
    kind: "store:deploy",
    action: "store-deployment",
    priority: "high",
    payload: { name, niche, ...req.body },
  });
  const task = await tasks.createTask({
    title: `Deploy: ${name || niche}`,
    type: "store:deploy",
    toolId: "deploy-store",
    payload: req.body,
    priority: "high",
  });
  res.json({ ok: true, ticket, task });
});

/* ── Arbitrage snapshot ────────────────────────────────────────────────── */

app.get("/api/arbitrage", async (_req, res) => {
  const scan = await scanAll({ minRoi: 0.3 });
  res.json({
    mode: process.env.ACE_MODE === "live" ? "live" : "dry-run",
    ...scan,
    opportunities: scan.opportunities,
  });
});

app.get("/api/arbitrage/scan", async (req, res) => {
  res.json(await scanAll({ minRoi: Number(req.query.minRoi) || 0.5 }));
});

app.post("/api/arbitrage/execute", async (req, res) => {
  const simulated = process.env.ACE_MODE !== "live" || process.env.CRYPTO_ARB_AUTO_EXECUTE !== "true";
  const entry = {
    at: new Date().toISOString(),
    opportunityId: req.body.opportunityId,
    pair: req.body.pair,
    simulated,
    result: simulated ? "dry-run simulated execution" : "queued for human confirmation",
  };
  await mkdir(join(DATA("logs")), { recursive: true });
  await appendFile(
    DATA("logs/agent-actions.log"),
    `${entry.at} [INFO] arb execute ${entry.pair} simulated=${simulated}\n`,
  );
  const log = await readJson(DATA("billing-log.json"), []);
  if (Array.isArray(log)) log.push({ type: "arb-execute", ...entry });
  await writeJson(DATA("billing-log.json"), log);
  res.json({
    ok: true,
    simulated,
    message: simulated
      ? "Simulated execution — set ACE_MODE=live + human confirm for real trades"
      : "Execution queued",
  });
});

const PORT = Number(process.env.ACE_API_PORT) || 3847;

async function bootServices() {
  await agentLoop.boot();
  await syncAndMerge().catch(() => {});
  const iv = setInterval(() => {
    syncAndMerge().catch(() => {});
    tasks.generateTasksFromSignals().catch(() => {});
  }, Number(process.env.ACE_PORTFOLIO_SYNC_MS) || 120_000);
  iv.unref?.();
}

app.listen(PORT, () => {
  console.log(`ACE API → http://localhost:${PORT}`);
  void bootServices();
});
