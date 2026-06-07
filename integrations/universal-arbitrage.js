/**
 * Universal arbitrage scanner — crypto, retail gaps, cross-marketplace spreads.
 * Detection only; execution requires human gate or ACE_MODE=live + explicit confirm.
 */

import { findCryptoArbitrage } from "../agents/product-research/crypto-arbitrage.js";
import { findPriceGaps } from "../agents/product-research/price-gap.js";
import { findTrendingNiches } from "../agents/product-research/niche-intel.js";

const MARKETPLACE_PAIRS = [
  { buy: "shopify", sell: "etsy", sku: "Digital Planner", buyPrice: 12, sellPrice: 28, category: "digital" },
  { buy: "etsy", sell: "whop", sku: "Membership Bundle", buyPrice: 19, sellPrice: 49, category: "membership" },
  { buy: "whop", sell: "shopify", sku: "Course Access", buyPrice: 35, sellPrice: 79, category: "education" },
];

function roi(buy, sell) {
  if (!buy || buy <= 0) return 0;
  return Math.round(((sell - buy) / buy) * 1000) / 10;
}

export async function scanAll(opts = {}) {
  const minRoi = opts.minRoi ?? 0.5;
  const [crypto, retail, niches] = await Promise.all([
    findCryptoArbitrage(),
    findPriceGaps(),
    findTrendingNiches().catch(() => []),
  ]);

  const opportunities = [];

  opportunities.push({
    id: "crypto-btc-cross",
    type: "crypto",
    pair: `${crypto.coin}/USD`,
    buy: crypto.buyExchange,
    sell: crypto.sellExchange,
    buyPrice: crypto.buyPrice,
    sellPrice: crypto.sellPrice,
    roi: crypto.ROI,
    profit: crypto.profit,
    signal: crypto.ROI >= 1 ? "hot" : crypto.ROI >= 0.3 ? "warm" : "neutral",
    live: true,
    note: crypto.note,
  });

  for (const g of retail) {
    opportunities.push({
      id: `retail-${g.product.toLowerCase().replace(/\s+/g, "-")}`,
      type: "retail",
      pair: g.product,
      buy: g.source,
      sell: "Amazon",
      buyPrice: g.buyPrice,
      sellPrice: g.sellPrice,
      roi: g.ROI,
      profit: g.profit,
      niche: g.niche,
      signal: g.ROI >= 50 ? "hot" : g.ROI >= 25 ? "warm" : "neutral",
      live: false,
      note: "Sample retail gap — wire PA-API for live SKUs",
    });
  }

  for (const m of MARKETPLACE_PAIRS) {
    const r = roi(m.buyPrice, m.sellPrice);
    opportunities.push({
      id: `mkt-${m.buy}-${m.sell}-${m.sku.toLowerCase().replace(/\s+/g, "-")}`,
      type: "marketplace",
      pair: m.sku,
      buy: m.buy,
      sell: m.sell,
      buyPrice: m.buyPrice,
      sellPrice: m.sellPrice,
      roi: r,
      profit: m.sellPrice - m.buyPrice,
      category: m.category,
      signal: r >= 100 ? "hot" : r >= 40 ? "warm" : "neutral",
      live: false,
      note: "Cross-listing spread — sync channels for live inventory",
    });
  }

  for (const n of niches.slice(0, 5)) {
    const spread = Math.abs(n.gain24h ?? n.change24h ?? 0);
    if (spread < 3) continue;
    opportunities.push({
      id: `niche-${n.id || n.symbol}`,
      type: "niche",
      pair: n.name || n.symbol,
      buy: "research",
      sell: "store-deploy",
      roi: spread,
      signal: spread >= 10 ? "hot" : "warm",
      live: true,
      note: `24h mover ${spread.toFixed(1)}% — auto-queue store if ROI threshold met`,
    });
  }

  const filtered = opportunities.filter((o) => o.roi >= minRoi).sort((a, b) => b.roi - a.roi);

  return {
    scannedAt: new Date().toISOString(),
    total: filtered.length,
    hot: filtered.filter((o) => o.signal === "hot").length,
    categories: {
      crypto: filtered.filter((o) => o.type === "crypto").length,
      retail: filtered.filter((o) => o.type === "retail").length,
      marketplace: filtered.filter((o) => o.type === "marketplace").length,
      niche: filtered.filter((o) => o.type === "niche").length,
    },
    opportunities: filtered,
  };
}
