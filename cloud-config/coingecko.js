/**
 * CoinGecko API wrapper — READ ONLY.
 *
 * This client only reads public market data. It never places orders or moves
 * funds. That boundary is deliberate: automated trade execution is gated
 * elsewhere behind explicit human confirmation.
 */
export class CoinGeckoClient {
  constructor(config, logger) {
    this.cfg = config.coingecko;
    this.log = logger?.child("coingecko");
  }

  /** @param {string[]} ids CoinGecko coin ids */
  async getMarkets(ids) {
    if (!ids?.length) return [];
    const url = new URL(`${this.cfg.apiBase}/coins/markets`);
    url.searchParams.set("vs_currency", "usd");
    url.searchParams.set("ids", ids.join(","));
    url.searchParams.set("price_change_percentage", "24h");
    const headers = { accept: "application/json" };
    if (this.cfg.apiKey) headers["x-cg-demo-api-key"] = this.cfg.apiKey;

    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        this.log?.warn(`CoinGecko ${res.status} ${res.statusText}`);
        return [];
      }
      const data = await res.json();
      return data.map((d) => ({
        id: d.id,
        symbol: d.symbol,
        priceUsd: d.current_price,
        change24hPct: d.price_change_percentage_24h ?? 0,
        high24hUsd: d.high_24h,
        low24hUsd: d.low_24h,
      }));
    } catch (err) {
      this.log?.warn("CoinGecko request errored", err);
      return [];
    }
  }

  /** Convenience: fetch simple price for a single coin. */
  async getPrice(id) {
    const [row] = await this.getMarkets([id]);
    return row?.priceUsd ?? null;
  }
}
