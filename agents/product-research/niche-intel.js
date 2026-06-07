import { getRuntime } from "../../agent-core/runtime.js";

const SEED_NICHES = [
  "eco-friendly pet toys",
  "minimalist desk accessories",
  "home barista gear",
  "travel-size skincare",
  "smart garden kits",
];

const FALLBACK_GAINERS = [
  { name: "Solana", symbol: "sol", gain24h: 8.2, volume24h: 2_400_000_000 },
  { name: "Ethereum", symbol: "eth", gain24h: 5.1, volume24h: 18_000_000_000 },
  { name: "Bitcoin", symbol: "btc", gain24h: 3.4, volume24h: 32_000_000_000 },
];

/**
 * Fetch top 24h gainers from CoinGecko (read-only).
 * Uses the public markets endpoint sorted by percent_change_24h_desc.
 * Falls back to seed data when the API is unavailable.
 */
export async function findTrendingNiches() {
  const cfg = getRuntime().config.coingecko;
  const url = new URL(`${cfg.apiBase}/coins/markets`);
  url.searchParams.set("vs_currency", "usd");
  url.searchParams.set("order", "percent_change_24h_desc");
  url.searchParams.set("per_page", "10");
  url.searchParams.set("page", "1");
  url.searchParams.set("price_change_percentage", "24h");

  const headers = { accept: "application/json" };
  if (cfg.apiKey) headers["x-cg-demo-api-key"] = cfg.apiKey;

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
    const data = await res.json();
    return data.map((coin) => ({
      name: coin.name,
      symbol: coin.symbol,
      gain24h: coin.price_change_percentage_24h ?? 0,
      volume24h: coin.total_volume ?? 0,
    }));
  } catch {
    return FALLBACK_GAINERS;
  }
}

/** LLM/seed niche picker (used by legacy flows). */
export async function findTrendingNichesLLM(inference, count = 3) {
  try {
    const prompt = await inference.loadPrompt("create-niche-research.prompt", { count });
    const out = await inference.complete(prompt || `List ${count} trending e-commerce niches.`, {
      json: true,
    });
    const parsed = JSON.parse(out);
    if (Array.isArray(parsed?.niches) && parsed.niches.length) {
      return parsed.niches.slice(0, count);
    }
  } catch {
    /* fall through */
  }
  return shuffle(SEED_NICHES).slice(0, count);
}

export function scoreNiche(niche, { gapCount = 0, avgMarginPct = 0 } = {}) {
  const hash = [...niche].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const demand = 40 + (hash % 40);
  const competition = hash % 50;
  const score = Math.round(
    demand * 0.5 + avgMarginPct * 0.8 + gapCount * 3 - competition * 0.4,
  );
  return { score, demand, competition, viable: score >= 55 };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
