/**
 * Retail price-gap finder — Walmart → Amazon style comparison.
 *
 * NOTE: These are illustrative sample products. For production, use official
 * partner APIs (Amazon PA-API, Walmart Affiliate API, Keepa, etc.) instead of
 * scraping retailer sites.
 */

const SAMPLE_PRODUCTS = [
  { name: "Vape Kit", walmart: 25, amazon: 45, niche: "vape accessories" },
  { name: "Print Hoodie", walmart: 15, amazon: 35, niche: "custom apparel" },
  { name: "Book Set", walmart: 10, amazon: 28, niche: "book bundles" },
];

/**
 * Compare source (Walmart) vs destination (Amazon) prices and compute ROI.
 * ROI = ((sell - buy) / buy) * 100  (matches your snippet formula)
 */
export async function findPriceGaps() {
  const gaps = SAMPLE_PRODUCTS.map((p) => {
    const ROI = ((p.amazon - p.walmart) / p.walmart) * 100;
    return {
      product: p.name,
      niche: p.niche,
      source: "Walmart",
      buyPrice: p.walmart,
      sellPrice: p.amazon,
      ROI: Math.round(ROI * 10) / 10,
      profit: p.amazon - p.walmart,
    };
  });
  return gaps.sort((a, b) => b.ROI - a.ROI);
}

export function averageMargin(gaps) {
  if (!gaps.length) return 0;
  return Math.round((gaps.reduce((s, g) => s + g.ROI, 0) / gaps.length) * 10) / 10;
}
