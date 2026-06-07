import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { Logger } from "./logger.js";
import { TicketSystem, bindTicketSystem, processTicket } from "./ticket-system.js";
import { StateManager, bindStateManager, logState, getState } from "./state-manager.js";
import { Inference, bindInference, inferAction } from "./inference.js";
import { handleError, circuitBreaker, sleep } from "./error-handler.js";
import { setRuntime } from "./runtime.js";
import { BaseAgent } from "./base-agent.js";

import { VercelClient } from "../cloud-config/vercel.js";
import { SupabaseClient } from "../cloud-config/supabase.js";
import { StripeClient } from "../cloud-config/stripe.js";
import { CoinGeckoClient } from "../cloud-config/coingecko.js";
import { HetznerClient } from "../cloud-config/hetzner.js";

import * as productResearch from "../agents/product-research/index.js";
import * as storeDeployment from "../agents/store-deployment/index.js";
import * as billingArbitrage from "../agents/billing-arbitrage/index.js";
import * as selfMaintain from "../agents/self-maintain/index.js";

/* Re-export functional APIs used by AgentLoop (matches your snippet surface). */
export { processTicket, logState, getState, inferAction, handleError, circuitBreaker, BaseAgent };

const TICK_INTERVAL = Number(process.env.ACE_HEARTBEAT_MS) || 30_000;
const MAX_TICKS_BEFORE_RESET = 100;

/* ────────────────────────────── Config ─────────────────────────────────── */

async function loadEnvFile(path = ".env") {
  try {
    const raw = await readFile(path, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!m) continue;
      const [, key, valueRaw] = m;
      if (process.env[key] !== undefined && process.env[key] !== "") continue;
      process.env[key] = valueRaw.replace(/^["']|["']$/g, "");
    }
  } catch {
    /* no .env */
  }
}

export function loadConfig() {
  const list = (v, d) =>
    (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : d);
  return {
    heartbeatMs: Number(process.env.ACE_HEARTBEAT_MS) || TICK_INTERVAL,
    logLevel: process.env.ACE_LOG_LEVEL || "info",
    mode: process.env.ACE_MODE === "live" ? "live" : "dry-run",
    plan: {
      priceCents: Number(process.env.ACE_PLAN_PRICE_CENTS) || 35000,
      currency: process.env.ACE_PLAN_CURRENCY || "zar",
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || "",
      baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    },
    supabase: {
      url: process.env.SUPABASE_URL || "",
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
      accessToken: process.env.SUPABASE_ACCESS_TOKEN || "",
    },
    stripe: {
      secretKey: process.env.STRIPE_SECRET_KEY || "",
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
      priceId: process.env.STRIPE_PRICE_ID || "",
    },
    vercel: {
      token: process.env.VERCEL_TOKEN || "",
      teamId: process.env.VERCEL_TEAM_ID || "",
    },
    coingecko: {
      apiBase: process.env.COINGECKO_API_BASE || "https://api.coingecko.com/api/v3",
      apiKey: process.env.COINGECKO_API_KEY || "",
      watchlist: list(process.env.CRYPTO_WATCHLIST, ["bitcoin", "ethereum", "solana"]),
      alertSpreadPct: Number(process.env.CRYPTO_ALERT_SPREAD_PCT) || 3,
      autoExecute: process.env.CRYPTO_ARB_AUTO_EXECUTE === "true",
    },
    hetzner: { apiToken: process.env.HETZNER_API_TOKEN || "" },
  };
}

/* ────────────────────────────── AgentLoop ─────────────────────────────── */

/**
 * Core heartbeat loop — matches your AgentLoop design:
 *   get ticket → infer action (LLM) → execute agent → update ticket → log state
 */
export class AgentLoop {
  constructor(ctx) {
    this.ctx = ctx;
    this.tickCount = 0;
    this.errorCount = 0;
    this.isRunning = false;
    this._loopPromise = null;
  }

  startLoop() {
    if (this.isRunning) return;
    this.ctx.logger.info("ACE Agent Loop starting…");
    this.isRunning = true;
    this._loopPromise = this.loop();
  }

  async loop() {
    await billingArbitrage.initAgent?.();
    await selfMaintain.initAgent?.();

    while (this.isRunning) {
      let ticket = null;
      try {
        if (circuitBreaker(this.errorCount)) {
          this.ctx.logger.warn("Circuit breaker triggered — stopping.");
          this.isRunning = false;
          return;
        }

        ticket = processTicket("get-next");
        if (!ticket) {
          this.ctx.logger.debug("No tickets — waiting…");
          await this.runIdleWork();
          await sleep(this.ctx.config.heartbeatMs);
          continue;
        }

        this.ctx.logger.info(`Processing ticket: ${ticket.id} — ${ticket.action}`);
        const action = await inferAction(ticket);
        const result = await this.executeAction(action, ticket);

        if (ticket.status === "in_progress") {
          processTicket("update", ticket.id, { status: "completed", result });
        } else {
          processTicket("update", ticket.id, { result });
        }

        logState({
          ticketId: ticket.id,
          action,
          result,
          timestamp: new Date(),
        });

        this.errorCount = 0;
        this.tickCount++;

        if (this.tickCount >= MAX_TICKS_BEFORE_RESET) {
          this.ctx.logger.info("Resetting agent context…");
          this.tickCount = 0;
          processTicket("reset-context");
        }
      } catch (error) {
        this.ctx.logger.error("Agent loop error:", error);
        this.errorCount++;
        if (ticket) this.ctx.tickets.fail(ticket, error);
        handleError(error, {
          ticketId: ticket?.id,
          logger: this.ctx.logger,
          state: this.ctx.state,
        });
      }

      await sleep(this.ctx.config.heartbeatMs);
    }
  }

  async executeAction(action, ticket) {
    switch (action.type) {
      case "product-research":
        return productResearch.execute(ticket);
      case "store-deployment":
        return storeDeployment.execute(ticket);
      case "billing-arbitrage":
        return billingArbitrage.execute(ticket);
      case "self-maintain":
        return selfMaintain.execute(ticket);
      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  async runIdleWork() {
    try {
      await productResearch.runIdle?.();
      await selfMaintain.runIdle?.();
    } catch (err) {
      this.ctx.logger.debug("Idle work error (non-fatal)", err);
    }
  }

  /** CLI / daemon entry — starts the background loop. */
  async start() {
    this.ctx.logger.info(
      `Engine starting in '${this.ctx.config.mode}' mode (AgentLoop).`,
    );
    this.startLoop();
    this.ctx.bus.emit("heartbeat", { tick: 0, at: new Date().toISOString() });
  }

  async waitUntilIdle({ timeoutMs = 30_000, pollMs = 200 } = {}) {
    const start = Date.now();
    for (;;) {
      const s = this.ctx.tickets.stats();
      if (s.queued === 0 && s.in_progress === 0) return true;
      if (Date.now() - start > timeoutMs) return false;
      await sleep(pollMs);
    }
  }

  async stop(reason = "manual") {
    if (!this.isRunning) return;
    this.ctx.logger.info(`Agent Loop stopping (${reason})…`);
    this.isRunning = false;
    await billingArbitrage.shutdownAgent?.();
    await selfMaintain.shutdownAgent?.();
    await this.ctx.tickets.flush();
    await this.ctx.state.flush();
    this.ctx.logger.info("Agent Loop stopped.");
  }
}

/* ────────────────────────────── Composition ────────────────────────────── */

export async function createContext() {
  await loadEnvFile();
  const config = loadConfig();
  const logger = new Logger(config.logLevel, "ace");
  const bus = new EventEmitter();

  const tickets = new TicketSystem("data/tickets.json", { bus, logger });
  await tickets.init();

  const state = new StateManager("data/state.json");
  await state.load();

  const inference = new Inference({
    apiKey: config.openai.apiKey,
    baseUrl: config.openai.baseUrl,
    model: config.openai.model,
    mode: config.mode,
    logger,
  });

  const cloud = {
    vercel: new VercelClient(config, logger),
    supabase: new SupabaseClient(config, logger),
    stripe: new StripeClient(config, logger),
    coingecko: new CoinGeckoClient(config, logger),
    hetzner: new HetznerClient(config, logger),
  };

  const ctx = { config, logger, bus, tickets, state, inference, cloud };

  bindTicketSystem(tickets);
  bindStateManager(state);
  bindInference(inference);
  setRuntime(ctx);

  return ctx;
}

export async function createSystem() {
  const ctx = await createContext();
  const engine = new AgentLoop(ctx);

  ctx.bus.on("crypto:alert", (a) =>
    ctx.logger.warn(
      `CRYPTO ALERT ${a.coin}: ${a.spreadPct.toFixed(2)}% 24h spread @ $${a.priceUsd}`,
    ),
  );

  return { engine, ctx };
}

/* ────────────────────────────── Singleton (CLI start/stop) ─────────────── */

let _engine = null;
let _ctx = null;

/** Shared agent loop instance — matches `require('../agent-core')` usage. */
export const agentLoop = {
  async boot() {
    if (!_engine) {
      const sys = await createSystem();
      _engine = sys.engine;
      _ctx = sys.ctx;
    }
    return { engine: _engine, ctx: _ctx };
  },
  async start() {
    const { engine, ctx } = await this.boot();
    await engine.start();
    ctx.logger.info("Agent loop running.");
    return engine;
  },
  async stop() {
    await _engine?.stop("cli-stop");
  },
  get engine() {
    return _engine;
  },
  get ctx() {
    return _ctx;
  },
};

export default agentLoop;

/* ────────────────────────────── Daemon entry ───────────────────────────── */

async function main() {
  const { engine, ctx } = await createSystem();
  const shutdown = async (reason) => {
    await engine.stop(reason);
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  engine.startLoop();
  ctx.logger.info("Agent loop running. Press Ctrl+C to stop.");
}

const isDirectRun = process.argv[1] === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error("Fatal ACE error:", err);
    process.exit(1);
  });
}
