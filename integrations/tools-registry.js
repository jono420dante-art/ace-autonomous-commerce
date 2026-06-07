/**
 * Extensible tools registry — invoked from dashboard or agent loop.
 */

import { processTicket } from "../agent-core/ticket-system.js";
import * as gateway from "./marketplace-gateway.js";
import { scanAll } from "./universal-arbitrage.js";
import { syncAndMerge } from "./portfolio-hub.js";

export const TOOLS = [
  {
    id: "research-niche",
    name: "Research Niche",
    category: "research",
    description: "Run full product research pipeline (CoinGecko + retail gaps + crypto arb)",
    action: "research:niche",
  },
  {
    id: "deploy-store",
    name: "Deploy Store",
    category: "deploy",
    description: "Queue a new storefront deployment from template",
    action: "store:deploy",
  },
  {
    id: "sync-all",
    name: "Sync All Channels",
    category: "sync",
    description: "Pull Shopify, Etsy, Whop, arbitrage and merge into portfolio",
  },
  {
    id: "scan-arbitrage",
    name: "Scan Arbitrage",
    category: "arbitrage",
    description: "Universal scan: crypto, retail, marketplace, niche movers",
  },
  {
    id: "execute-arb",
    name: "Execute Arbitrage",
    category: "arbitrage",
    description: "Simulate or queue arbitrage execution (human-gated for live)",
  },
  {
    id: "pause-store",
    name: "Pause Store",
    category: "billing",
    description: "Pause a deployed store on billing failure",
    action: "billing:pause",
  },
  {
    id: "health-check",
    name: "Health Check",
    category: "maintain",
    description: "Run self-maintain health scan (tests + pm2 + logs)",
    action: "maintain:health",
  },
];

export async function runTool(toolId, params = {}) {
  const tool = TOOLS.find((t) => t.id === toolId);
  if (!tool) return { ok: false, error: `Unknown tool: ${toolId}` };

  switch (toolId) {
    case "sync-all": {
      const portfolio = await syncAndMerge();
      return { ok: true, tool: toolId, portfolio: portfolio.summary };
    }
    case "scan-arbitrage": {
      const scan = await scanAll(params);
      return { ok: true, tool: toolId, ...scan };
    }
    case "research-niche":
    case "deploy-store":
    case "pause-store":
    case "health-check": {
      const ticket = processTicket("create", {
        kind: tool.action,
        action: tool.action,
        priority: params.priority || "normal",
        payload: params,
      });
      return { ok: true, tool: toolId, ticket };
    }
    case "execute-arb": {
      const simulated = process.env.ACE_MODE !== "live";
      return {
        ok: true,
        tool: toolId,
        simulated,
        message: simulated ? "Simulated arb execution queued" : "Live execution requires confirm",
        opportunityId: params.opportunityId,
      };
    }
    default:
      if (tool.action) {
        const ticket = processTicket("create", { kind: tool.action, payload: params });
        return { ok: true, tool: toolId, ticket };
      }
      return { ok: false, error: "Tool not implemented" };
  }
}

export async function syncProvider(provider) {
  return gateway.sync(provider);
}

export function listTools() {
  return TOOLS;
}
