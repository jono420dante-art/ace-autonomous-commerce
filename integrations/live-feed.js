/**
 * Live data feed — real crypto prices + portfolio pulse for dashboard SSE.
 */

import { findCryptoArbitrage } from "../agents/product-research/crypto-arbitrage.js";
import { getPortfolio } from "./portfolio-hub.js";
import { scanAll } from "./universal-arbitrage.js";

const WATCHLIST_URL =
  "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&sparkline=false&price_change_percentage=24h";

export async function snapshot() {
  const [arb, markets, portfolio, scan] = await Promise.all([
    findCryptoArbitrage(),
    fetchMarkets(),
    getPortfolio().catch(() => null),
    scanAll({ minRoi: 0.5 }).catch(() => ({ opportunities: [], hot: 0 })),
  ]);

  const hot = scan.opportunities?.filter((o) => o.signal === "hot") || [];

  return {
    at: new Date().toISOString(),
    mode: process.env.ACE_MODE === "live" ? "live" : "dry-run",
    btc: {
      price: arb.prices?.binance || arb.buyPrice,
      spread: arb.ROI,
      buyExchange: arb.buyExchange,
      sellExchange: arb.sellExchange,
      prices: arb.prices,
    },
    markets: markets.slice(0, 8),
    portfolio: portfolio?.summary || { stores: 0, mrr: 0, opportunities: 0 },
    signals: hot.slice(0, 5).map((o) => ({
      id: o.id,
      type: o.type,
      pair: o.pair,
      roi: o.roi,
      signal: o.signal,
    })),
    chart: buildChartData(arb, markets),
  };
}

async function fetchMarkets() {
  try {
    const res = await fetch(WATCHLIST_URL, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`coingecko ${res.status}`);
    const data = await res.json();
    return data.map((c) => ({
      id: c.id,
      symbol: c.symbol,
      price: c.current_price,
      change24h: c.price_change_percentage_24h,
      volume: c.total_volume,
    }));
  } catch {
    return [
      { id: "bitcoin", symbol: "btc", price: 60800, change24h: 1.2 },
      { id: "ethereum", symbol: "eth", price: 3420, change24h: -0.8 },
      { id: "solana", symbol: "sol", price: 142, change24h: 3.1 },
    ];
  }
}

function buildChartData(arb, markets) {
  const candles = [];
  for (let i = 0; i < 32; i++) {
    const m = markets[i % markets.length];
    const up = (m?.change24h ?? 0) >= 0;
    candles.push({
      up,
      h: 25 + Math.abs(m?.change24h ?? 1) * 8 + Math.random() * 15,
      label: m?.symbol,
    });
  }
  if (arb?.ROI) {
    candles[candles.length - 1] = { up: arb.ROI > 0, h: Math.min(95, 30 + arb.ROI * 12), label: "arb" };
  }
  return candles;
}
