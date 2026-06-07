import { cryptoArbRoi } from "./roi-calculator.js";
import { getRuntime } from "../../agent-core/runtime.js";

/**
 * Simulate crypto arbitrage execution (matches your snippet).
 * Does NOT move real funds — returns a transaction record for logging/review.
 * Wire real exchange APIs here only with explicit human approval + risk limits.
 */
export async function executeCryptoArbitrage(arbOpportunity) {
  const ctx = getRuntime();
  ctx.logger.info(
    `Executing crypto arb (simulated): Buy ${arbOpportunity.buyExchange} → Sell ${arbOpportunity.sellExchange}`,
  );

  const execution = {
    transactionId: `TX-${Date.now()}`,
    coin: arbOpportunity.coin,
    buyExchange: arbOpportunity.buyExchange,
    sellExchange: arbOpportunity.sellExchange,
    buyPrice: arbOpportunity.buyPrice,
    sellPrice: arbOpportunity.sellPrice,
    profit: arbOpportunity.profit,
    ROI: arbOpportunity.ROI,
    simulated: true,
    timestamp: new Date().toISOString(),
  };

  ctx.state.record("arb-execution", execution);
  return execution;
}

/** Human-gated path for explicit `arb:execute` CLI tickets. */
export async function executeCryptoArb(ctx, opp, options = {}) {
  const roi = cryptoArbRoi({
    buyPrice: opp.buyPrice,
    sellPrice: opp.sellPrice,
    quantity: opp.quantity ?? 1,
  });

  const plan = {
    coin: opp.coin,
    buyPrice: opp.buyPrice,
    sellPrice: opp.sellPrice,
    quantity: opp.quantity ?? 1,
    roi,
    createdAt: new Date().toISOString(),
  };

  const humanConfirmed = Boolean(options.confirmedBy);
  const autoExecute = ctx.config.coingecko.autoExecute;

  if (!autoExecute || !humanConfirmed) {
    ctx.logger.warn(
      `[arb] Plan only — not executing. autoExecute=${autoExecute}, confirmed=${humanConfirmed}.`,
    );
    ctx.state.record("arb-plan", { ...plan, executed: false });
    return { executed: false, reason: "human-approval-required", plan };
  }

  const sim = await executeCryptoArbitrage({
    coin: opp.coin ?? "BTC",
    buyExchange: opp.buyExchange ?? "unknown",
    sellExchange: opp.sellExchange ?? "unknown",
    buyPrice: opp.buyPrice,
    sellPrice: opp.sellPrice,
    profit: opp.sellPrice - opp.buyPrice,
    ROI: roi.roiPct,
  });
  return { executed: true, plan, execution: sim };
}
