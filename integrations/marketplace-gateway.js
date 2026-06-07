/**
 * Unified gateway for Shopify, Etsy, Whop, and arbitrage engine hooks.
 * Live mode uses real API credentials from .env; dry-run returns simulated sync data.
 */

const PROVIDERS = {
  shopify: {
    name: "Shopify",
    env: ["SHOPIFY_STORE_URL", "SHOPIFY_ACCESS_TOKEN"],
    color: "#96bf48",
    features: ["products", "orders", "inventory", "webhooks"],
  },
  etsy: {
    name: "Etsy",
    env: ["ETSY_API_KEY", "ETSY_SHOP_ID"],
    color: "#f56400",
    features: ["listings", "orders", "reviews"],
  },
  whop: {
    name: "Whop",
    env: ["WHOP_API_KEY", "WHOP_COMPANY_ID"],
    color: "#7c3aed",
    features: ["memberships", "products", "payments", "webhooks"],
  },
  arbitrage: {
    name: "Arbitrage Engine",
    env: ["CRYPTO_ARB_AUTO_EXECUTE"],
    color: "#00e5ff",
    features: ["detect", "roi-calc", "alerts", "simulate-exec"],
  },
};

function isLive() {
  return process.env.ACE_MODE === "live";
}

function configured(provider) {
  const p = PROVIDERS[provider];
  if (!p) return false;
  return p.env.every((k) => Boolean(process.env[k]));
}

export function listProviders() {
  return Object.entries(PROVIDERS).map(([id, meta]) => ({
    id,
    ...meta,
    connected: configured(id) || id === "arbitrage",
    mode: isLive() ? "live" : "dry-run",
  }));
}

export async function getStatus(provider) {
  const meta = PROVIDERS[provider];
  if (!meta) return { error: "unknown provider" };
  return {
    provider,
    name: meta.name,
    connected: configured(provider) || provider === "arbitrage",
    mode: isLive() ? "live" : "dry-run",
    features: meta.features,
    missingEnv: meta.env.filter((k) => !process.env[k]),
  };
}

export async function connect(provider, credentials = {}) {
  const status = await getStatus(provider);
  if (isLive() && status.missingEnv?.length) {
    return { ok: false, message: `Missing env: ${status.missingEnv.join(", ")}` };
  }
  return {
    ok: true,
    provider,
    connected: true,
    simulated: !isLive(),
    credentialsReceived: Object.keys(credentials),
  };
}

export async function sync(provider, opts = {}) {
  const live = isLive() && configured(provider);

  if (provider === "shopify") {
    if (!live) {
      return {
        ok: true,
        simulated: true,
        products: 12,
        orders: 3,
        revenue: 4250,
        message: "Simulated Shopify sync",
      };
    }
    const url = `${process.env.SHOPIFY_STORE_URL}/admin/api/2024-01/products.json`;
    const res = await fetch(url, {
      headers: { "X-Shopify-Access-Token": process.env.SHOPIFY_ACCESS_TOKEN },
    });
    const data = await res.json();
    return { ok: res.ok, products: data.products?.length ?? 0 };
  }

  if (provider === "etsy") {
    if (!live) {
      return { ok: true, simulated: true, listings: 8, orders: 2, message: "Simulated Etsy sync" };
    }
    return { ok: true, message: "Wire Etsy Open API v3 listing endpoint here" };
  }

  if (provider === "whop") {
    if (!live) {
      return {
        ok: true,
        simulated: true,
        members: 47,
        mrr: 16450,
        products: 3,
        message: "Simulated Whop sync",
      };
    }
    const res = await fetch("https://api.whop.com/api/v2/memberships", {
      headers: { Authorization: `Bearer ${process.env.WHOP_API_KEY}` },
    });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  }

  if (provider === "arbitrage") {
    const { findCryptoArbitrage } = await import("../agents/product-research/crypto-arbitrage.js");
    const arb = await findCryptoArbitrage();
    return { ok: true, arb, signal: arb.ROI > 1 ? "opportunity" : "neutral" };
  }

  return { ok: false, error: "unknown provider" };
}
