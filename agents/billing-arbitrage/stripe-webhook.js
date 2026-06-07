import { readFile, writeFile } from "node:fs/promises";

const CLIENTS_FILE = "data/clients.json";

/**
 * Apply a (verified) Stripe event to engine state. Called by the billing agent
 * when a `billing:webhook` ticket is processed or a `stripe:webhook` bus event
 * fires. Returns a short description of what changed.
 */
export async function handleStripeEvent(ctx, event) {
  const type = event?.type;
  const obj = event?.data?.object ?? {};
  const storeId = obj.metadata?.storeId || obj.client_reference_id;

  switch (type) {
    case "checkout.session.completed":
    case "invoice.paid":
      await updateClient(storeId, (c) => {
        c.paid = true;
        c.status = "active";
      });
      ctx.state.incr("activeSubscriptions");
      ctx.logger.info(`[billing] Payment confirmed for '${storeId}'.`);
      return `marked '${storeId}' paid/active`;

    case "invoice.payment_failed":
    case "customer.subscription.deleted":
      ctx.logger.warn(`[billing] Payment problem for '${storeId}' — queueing pause.`);
      ctx.tickets.create({
        kind: "store:pause",
        priority: "high",
        payload: { storeId, reason: type },
      });
      return `queued pause for '${storeId}'`;

    default:
      ctx.logger.debug(`[billing] Ignoring event '${type}'.`);
      return `ignored '${type}'`;
  }
}

async function updateClient(storeId, mutate) {
  if (!storeId) return;
  let db = [];
  try {
    db = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
  } catch {
    return;
  }
  const client = db.find((c) => c.storeId === storeId || c.id === storeId);
  if (!client) return;
  mutate(client);
  await writeFile(CLIENTS_FILE, JSON.stringify(db, null, 2), "utf8");
}
