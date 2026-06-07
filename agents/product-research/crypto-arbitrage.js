/**
 * Crypto arbitrage DETECTION (read-only).
 *
 * Compares BTC bid/spot prices across public exchange APIs. This does NOT place
 * orders or move funds — it only surfaces a spread signal for human review.
 */

const EXCHANGES = [
  {
    id: "binance",
    url: "https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT",
    parse: (data) => Number(data.price),
  },
  {
    id: "coinbase",
    url: "https://api.coinbase.com/v2/prices/BTC-USD/spot",
    parse: (data) => Number(data?.data?.amount),
  },
  {
    id: "kraken",
    url: "https://api.kraken.com/0/public/Ticker?pair=XBTUSD",
    parse: (data) => {
      const pair = data?.result?.XXBTZUSD;
      return pair ? Number(pair.c?.[0]) : NaN;
    },
  },
];

const FALLBACK_PRICES = { binance: 60800, coinbase: 60850, kraken: 60790 };

/**
 * Compare BTC prices across exchanges. Returns spread + ROI estimate.
 * Falls back to static prices when an exchange API is unreachable.
 */
export async function findCryptoArbitrage() {
  const prices = {};

  for (const ex of EXCHANGES) {
    try {
      const res = await fetch(ex.url, { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(`${ex.id} ${res.status}`);
      const data = await res.json();
      const price = ex.parse(data);
      if (!Number.isFinite(price)) throw new Error(`${ex.id} bad price`);
      prices[ex.id] = price;
    } catch {
      prices[ex.id] = FALLBACK_PRICES[ex.id];
    }
  }

  const values = Object.values(prices);
  const minPrice = Math.min(...values);
  const maxPrice = Math.max(...values);
  const profit = maxPrice - minPrice;
  const ROI = minPrice > 0 ? (profit / minPrice) * 100 : 0;

  return {
    coin: "BTC",
    buyExchange: Object.keys(prices).find((k) => prices[k] === minPrice),
    sellExchange: Object.keys(prices).find((k) => prices[k] === maxPrice),
    buyPrice: minPrice,
    sellPrice: maxPrice,
    profit: Math.round(profit * 100) / 100,
    ROI: Math.round(ROI * 100) / 100,
    prices,
    note: "Detection only — fees, transfer latency, and withdrawal limits not included.",
  };
}

/** Watchlist-based 24h spread signals (used by idle scan). */
export async function detectCryptoOpportunities(coingecko, watchlist, minSpreadPct) {
  const markets = await coingecko.getMarkets(watchlist);
  const opportunities = [];
  for (const m of markets) {
    if (!m.low24hUsd || m.low24hUsd <= 0) continue;
    const spreadPct = ((m.high24hUsd - m.low24hUsd) / m.low24hUsd) * 100;
    if (spreadPct >= minSpreadPct) {
      opportunities.push({
        coin: m.id,
        symbol: m.symbol,
        priceUsd: m.priceUsd,
        spreadPct: Math.round(spreadPct * 100) / 100,
        note: "24h volatility signal — not guaranteed arbitrage.",
      });
    }
  }
  return opportunities.sort((a, b) => b.spreadPct - a.spreadPct);
}
