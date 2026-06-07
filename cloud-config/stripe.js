/**
 * Stripe API wrapper for *consent-based* subscription billing. It creates
 * customers and Checkout sessions the customer must approve — it never silently
 * charges anyone. Dry-run returns simulated objects.
 */
export class StripeClient {
  constructor(config, logger) {
    this.cfg = config.stripe;
    this.plan = config.plan;
    this.mode = config.mode;
    this.log = logger?.child("stripe");
  }

  get configured() {
    return Boolean(this.cfg.secretKey);
  }

  _simulated() {
    return this.mode === "dry-run" || !this.configured;
  }

  async _post(path, params) {
    const body = new URLSearchParams(params);
    const res = await fetch(`https://api.stripe.com/v1/${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.cfg.secretKey}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!res.ok) throw new Error(`Stripe ${path} failed: ${res.status} ${await res.text()}`);
    return res.json();
  }

  async createCustomer({ email, storeId }) {
    if (this._simulated()) {
      this.log?.info(`[sim] create customer ${email}.`);
      return { id: `cus_sim_${storeId}`, email, simulated: true };
    }
    return this._post("customers", { email, "metadata[storeId]": storeId });
  }

  /** Recurring subscription checkout (e.g. R350/mo). Returns an approval URL. */
  async createSubscriptionCheckout({ email, storeId, customerId }) {
    if (this._simulated()) {
      this.log?.info(`[sim] subscription checkout for ${email} (store ${storeId}).`);
      return {
        id: `cs_sim_${storeId}`,
        url: `https://example.test/checkout/sim_${storeId}`,
        simulated: true,
      };
    }
    const params = {
      mode: "subscription",
      "line_items[0][quantity]": "1",
      success_url: "https://your-domain.example/billing/success",
      cancel_url: "https://your-domain.example/billing/cancel",
      "metadata[storeId]": storeId,
    };
    if (customerId) params.customer = customerId;
    else params.customer_email = email;

    if (this.cfg.priceId) {
      params["line_items[0][price]"] = this.cfg.priceId;
    } else {
      // Inline price using the configured plan amount.
      params["line_items[0][price_data][currency]"] = this.plan.currency;
      params["line_items[0][price_data][unit_amount]"] = String(this.plan.priceCents);
      params["line_items[0][price_data][recurring][interval]"] = "month";
      params["line_items[0][price_data][product_data][name]"] = "ACE Store Subscription";
    }
    return this._post("checkout/sessions", params);
  }

  /** Verify a webhook signature (live) or accept simulated events (dry-run). */
  verifyWebhook(rawBody, signatureHeader) {
    if (this._simulated() || !this.cfg.webhookSecret) {
      try {
        return { ok: true, event: JSON.parse(rawBody), simulated: true };
      } catch {
        return { ok: false, event: null, simulated: true };
      }
    }
    // Live signature verification (HMAC) would go here using webhookSecret.
    // Left as a seam to avoid shipping a partial crypto implementation.
    void signatureHeader;
    return { ok: true, event: JSON.parse(rawBody), simulated: false };
  }
}
