/**
 * Business portfolio hub — merges all channels, stores, arbitrage, and revenue.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as gateway from "./marketplace-gateway.js";
import { scanAll } from "./universal-arbitrage.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PORTFOLIO_FILE = join(ROOT, "data", "portfolio.json");

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

export async function buildPortfolio() {
  const clients = await readJson(join(ROOT, "data", "clients.json"), []);
  const products = await readJson(join(ROOT, "data", "products.json"), {});
  const billing = await readJson(join(ROOT, "data", "billing-log.json"), []);
  const state = await readJson(join(ROOT, "data", "state.json"), { counters: {} });
  const scan = await scanAll({ minRoi: 0.3 });

  const channels = {};
  for (const p of gateway.listProviders()) {
    const sync = await gateway.sync(p.id).catch(() => ({ ok: false }));
    channels[p.id] = {
      name: p.name,
      connected: p.connected,
      mode: p.mode,
      ...sync,
      lastSync: new Date().toISOString(),
    };
  }

  const stores = Array.isArray(clients) ? clients : clients.stores || [];
  const revenue = {
    mrr: channels.whop?.mrr || stores.length * 350, // ZAR monthly estimate per store
    shopifyRevenue: channels.shopify?.revenue || 0,
    etsyOrders: channels.etsy?.orders || 0,
    totalStores: stores.length,
  };

  const portfolio = {
    updatedAt: new Date().toISOString(),
    summary: {
      stores: stores.length,
      channels: Object.keys(channels).length,
      opportunities: scan.total,
      hotSignals: scan.hot,
      mrr: revenue.mrr,
      mode: process.env.ACE_MODE === "live" ? "live" : "dry-run",
    },
    channels,
    stores: stores.map((s) => ({
      name: s.name || s.storeName,
      niche: s.niche,
      status: s.status || "active",
      url: s.url || s.vercelUrl,
      stripeCustomerId: s.stripeCustomerId,
    })),
    arbitrage: scan,
    products: {
      niches: products.niches || [],
      priceGaps: products.priceGaps || [],
      cryptoArb: products.cryptoArb || scan.opportunities.find((o) => o.type === "crypto"),
    },
    billing: Array.isArray(billing) ? billing.slice(-20) : [],
    counters: state.counters || {},
  };

  await mkdir(dirname(PORTFOLIO_FILE), { recursive: true });
  await writeFile(PORTFOLIO_FILE, JSON.stringify(portfolio, null, 2), "utf8");
  return portfolio;
}

export async function getPortfolio() {
  try {
    const raw = await readFile(PORTFOLIO_FILE, "utf8");
    const p = JSON.parse(raw);
    const age = Date.now() - new Date(p.updatedAt).getTime();
    if (age > 60_000) return buildPortfolio();
    return p;
  } catch {
    return buildPortfolio();
  }
}

export async function syncAndMerge() {
  return buildPortfolio();
}
