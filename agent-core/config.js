// Zero-dependency .env loader + validated config.
// (Small helper beyond the original tree so every entry point — agent + CLI —
// shares one config source without pulling in `dotenv`.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(__dirname, "..");

function loadDotEnv() {
  try {
    const raw = readFileSync(join(ROOT, ".env"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (!(key in process.env)) process.env[key] = value;
    }
  } catch {
    // No .env file — rely on real environment / defaults.
  }
}

loadDotEnv();

const list = (v, fallback) =>
  (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : fallback);
const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const bool = (v) => String(v).toLowerCase() === "true";

export const config = {
  root: ROOT,
  heartbeatMs: num(process.env.ACE_HEARTBEAT_MS, 5000),
  logLevel: process.env.ACE_LOG_LEVEL || "info",
  mode: process.env.ACE_MODE === "live" ? "live" : "dry-run",
  plan: {
    priceCents: num(process.env.ACE_PLAN_PRICE_CENTS, 35000),
    currency: (process.env.ACE_PLAN_CURRENCY || "zar").toLowerCase(),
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
    alertSpreadPct: num(process.env.CRYPTO_ALERT_SPREAD_PCT, 3),
    autoExecute: bool(process.env.CRYPTO_ARB_AUTO_EXECUTE),
  },
  hetzner: {
    apiToken: process.env.HETZNER_API_TOKEN || "",
  },
};

export const isLive = config.mode === "live";
