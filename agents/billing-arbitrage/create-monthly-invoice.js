import { getRuntime } from "../../agent-core/runtime.js";

/**
 * Create + finalize a monthly Stripe invoice for an active client (R350/mo).
 * Simulated in dry-run. Uses fetch (no stripe SDK).
 */
export async function createMonthlyInvoice(client) {
  const ctx = getRuntime();
  const stripe = ctx.cloud.stripe;
  const priceId =
    process.env.STRIPE_MONTHLY_PRICE_ID || ctx.config.stripe.priceId || "";

  if (ctx.config.mode === "dry-run" || !stripe.configured) {
    const id = `inv_sim_${client.id ?? client.storeId}_${Date.now()}`;
    ctx.logger.info(`[sim] monthly invoice ${id} for '${client.id ?? client.storeId}'.`);
    return { id, status: "paid", simulated: true };
  }

  const customerId = client.stripeCustomerId;
  if (!customerId) throw new Error(`No stripeCustomerId on client ${client.id}`);

  const invoice = await stripe._post("invoices", {
    customer: customerId,
    collection_method: "charge_automatically",
    "metadata[store_id]": client.id ?? client.storeId,
    ...(priceId
      ? { "default_price": priceId }
      : {
          "pending_invoice_items_behavior": "include",
        }),
  });

  if (priceId) {
    await stripe._post("invoiceitems", {
      customer: customerId,
      price: priceId,
      invoice: invoice.id,
    });
  } else {
    await stripe._post("invoiceitems", {
      customer: customerId,
      amount: String(ctx.config.plan.priceCents),
      currency: ctx.config.plan.currency,
      description: "ACE Store Subscription (monthly)",
      invoice: invoice.id,
    });
  }

  const finalized = await stripe._post(`invoices/${invoice.id}/finalize`, {});
  return finalized;
}
