import { getRuntime } from "../../agent-core/runtime.js";

/**
 * Create a Stripe customer for the store owner.
 * Uses the cloud-config Stripe wrapper (fetch-based, no stripe SDK dep).
 */
export async function createStripeCustomer(email, storeName) {
  const ctx = getRuntime();
  const customer = await ctx.cloud.stripe.createCustomer({
    email,
    storeId: storeName,
  });
  ctx.logger.info(
    `Stripe customer ${customer.id} for '${storeName}'` +
      (customer.simulated ? " (simulated)" : ""),
  );
  return customer;
}
