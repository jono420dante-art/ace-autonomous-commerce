/**
 * Profit-margin / ROI math. Pure functions, no side effects.
 */

/** Net result of a hypothetical buy-low/sell-high crypto trade, after fees. */
export function cryptoArbRoi({
  buyPrice,
  sellPrice,
  quantity = 1,
  takerFeePct = 0.1, // per-side exchange fee
  withdrawalFlatUsd = 1.0, // network/withdrawal cost
}) {
  const gross = (sellPrice - buyPrice) * quantity;
  const buyFee = buyPrice * quantity * (takerFeePct / 100);
  const sellFee = sellPrice * quantity * (takerFeePct / 100);
  const fees = buyFee + sellFee + withdrawalFlatUsd;
  const net = gross - fees;
  const cost = buyPrice * quantity + buyFee;
  const roiPct = cost > 0 ? (net / cost) * 100 : 0;
  return {
    grossUsd: round(gross),
    feesUsd: round(fees),
    netUsd: round(net),
    roiPct: round(roiPct),
    profitable: net > 0,
  };
}

/** Monthly recurring value of a paying store after platform costs. */
export function storeMonthlyRoi({ planPriceCents, infraCostCents = 0 }) {
  const net = planPriceCents - infraCostCents;
  return {
    netCents: net,
    netMajor: round(net / 100),
    profitable: net > 0,
  };
}

function round(n) {
  return Math.round(n * 100) / 100;
}
