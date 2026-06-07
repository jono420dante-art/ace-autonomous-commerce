import { mkdir, writeFile } from "node:fs/promises";
import { processTicket } from "../../agent-core/ticket-system.js";
import { getRuntime } from "../../agent-core/runtime.js";
import { findTrendingNiches } from "./niche-intel.js";
import { findPriceGaps } from "./price-gap.js";
import { findCryptoArbitrage } from "./crypto-arbitrage.js";

const PRODUCTS_FILE = "data/products.json";
const HIGH_ROI_THRESHOLD = 50;

/**
 * Product Research Agent — scrapes multiple sources for arbitrage opportunities.
 *
 * Matches your execute() design:
 *   1. findTrendingNiches  (CoinGecko top gainers)
 *   2. findPriceGaps       (Walmart → Amazon ROI)
 *   3. findCryptoArbitrage (cross-exchange BTC spread, read-only)
 *   4. Persist to data/products.json
 *   5. Queue store:deploy tickets for price gaps with ROI > 50%
 */
export async function execute(ticket) {
  const ctx = getRuntime();
  ctx.logger.info(`Product Research Agent: ${ticket.action ?? ticket.kind}`);

  const results = {
    niches: await findTrendingNiches(),
    priceGaps: await findPriceGaps(),
    cryptoArb: await findCryptoArbitrage(),
    timestamp: new Date().toISOString(),
    ticketId: ticket.id,
  };

  await mkdir("data", { recursive: true });
  await writeFile(PRODUCTS_FILE, JSON.stringify(results, null, 2), "utf8");
  ctx.state.record("research", {
    nicheCount: results.niches.length,
    gapCount: results.priceGaps.length,
    cryptoROI: results.cryptoArb.ROI,
  });

  const highOpportunities = results.priceGaps.filter((gap) => gap.ROI > HIGH_ROI_THRESHOLD);
  const queued = [];

  for (const gap of highOpportunities) {
    const created = processTicket("create", {
      action: "store-deployment",
      kind: "store:deploy",
      priority: "high",
      parentId: ticket.id,
      payload: {
        niche: gap.niche,
        product: gap.product,
        ROI: gap.ROI,
        buyPrice: gap.buyPrice,
        sellPrice: gap.sellPrice,
        source: gap.source,
      },
    });
    queued.push(created.id);
    ctx.logger.info(
      `Queued store deploy ${created.id} for '${gap.product}' (ROI ${gap.ROI}%).`,
    );
  }

  if (results.cryptoArb.ROI >= 1) {
    ctx.bus.emit("crypto:alert", {
      coin: results.cryptoArb.coin,
      spreadPct: results.cryptoArb.ROI,
      priceUsd: results.cryptoArb.buyPrice,
      buyExchange: results.cryptoArb.buyExchange,
      sellExchange: results.cryptoArb.sellExchange,
    });
  }

  return { ...results, queuedDeploys: queued };
}

/** Idle scan — refresh cross-exchange BTC spread without a ticket. */
export async function runIdle() {
  const ctx = getRuntime();
  try {
    const arb = await findCryptoArbitrage();
    if (arb.ROI >= 1) {
      ctx.bus.emit("crypto:alert", {
        coin: arb.coin,
        spreadPct: arb.ROI,
        priceUsd: arb.buyPrice,
      });
    }
  } catch (err) {
    ctx.logger.debug("Idle crypto scan failed (non-fatal)", err);
  }
}
