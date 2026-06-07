import Stripe from "stripe";

const secret = process.env.STRIPE_SECRET_KEY;

export const stripe = secret ? new Stripe(secret) : null;

/** Create a one-time checkout session for the current cart. */
export async function createCheckoutSession({ email, lineItems, origin }) {
  if (!stripe) throw new Error("Stripe is not configured for this store.");
  return stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    line_items: lineItems,
    success_url: `${origin}/checkout/success`,
    cancel_url: `${origin}/cart`,
    metadata: { storeId: "{{STORE_ID}}" },
  });
}
