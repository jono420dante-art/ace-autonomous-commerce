import { readFile, writeFile } from "node:fs/promises";
import { getRuntime } from "../../agent-core/runtime.js";
import { findCryptoArbitrage } from "../product-research/crypto-arbitrage.js";
import { createMonthlyInvoice } from "./create-monthly-invoice.js";
import { pauseStore, setStorePaused } from "./pause-store.js";
import { executeCryptoArbitrage, executeCryptoArb } from "./crypto-arb-exec.js";
import { handleStripeEvent } from "./stripe-webhook.js";
import { storeMonthlyRoi } from "./roi-calculator.js";

const CLIENTS_FILE = "data/clients.json";
const BILLING_LOG_FILE = "data/billing-log.json";

let _webhookOff = null;

/**
 * Billing / Arbitrage Agent — matches your batch execute() design:
 *   1. Auto-bill monthly invoices for active clients
 *   2. Pause stores with failed payments (status === 'paused')
 *   3. Detect + simulate crypto arb when ROI > 1%
 *
 * Also handles pipeline tickets: billing:setup, billing:webhook, store:pause, arb:execute
 */
export async function execute(ticket) {
  const ctx = getRuntime();
  ctx.logger.info(`Billing/Arbitrage Agent: ${ticket.action ?? ticket.kind}`);

  switch (ticket.kind) {
    case "billing:setup":
      return setupBilling(ticket);
    case "billing:webhook":
      return { webhook: await handleStripeEvent(ctx, ticket.payload?.event) };
    case "store:pause":
      await setStorePaused(ctx, ticket.payload?.storeId, true, ticket.payload?.reason);
      return { paused: ticket.payload?.storeId };
    case "arb:execute":
      return executeCryptoArb(ctx, ticket.payload ?? ticket.data ?? {}, {
        confirmedBy: ticket.payload?.confirmedBy,
      });
    default:
      return runBillingCycle();
  }
}

/** Your batch billing + arb cycle (runs all clients). */
async function runBillingCycle() {
  const ctx = getRuntime();
  let clients = [];
  try {
    clients = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
  } catch {
    clients = [];
  }

  const results = {
    billed: [],
    paused: [],
    arbitrageExecuted: [],
  };

  // 1. Auto-bill monthly subscriptions
  for (const client of clients) {
    if (client.status === "active" && client.stripeCustomerId) {
      try {
        const invoice = await createMonthlyInvoice(client);
        results.billed.push({
          client: client.id ?? client.storeId,
          invoice: invoice.id,
        });
        client.lastBilledAt = new Date().toISOString();
      } catch (err) {
        ctx.logger.warn(`Invoice failed for ${client.id}`, err);
      }
    }
  }

  // 2. Pause stores with failed payments
  const failedPayments = clients.filter((c) => c.status === "paused");
  for (const client of failedPayments) {
    await pauseStore(client.vercelUrl ?? client.url ?? client.id);
    results.paused.push(client.id ?? client.storeId);
  }

  await writeFile(CLIENTS_FILE, JSON.stringify(clients, null, 2), "utf8");

  // 3. Crypto arbitrage if spread > 1% (simulated execution)
  const arbOpportunity = await findCryptoArbitrage();
  if (arbOpportunity.ROI > 1) {
    const execution = await executeCryptoArbitrage(arbOpportunity);
    results.arbitrageExecuted.push(execution);
    ctx.bus.emit("crypto:alert", {
      coin: arbOpportunity.coin,
      spreadPct: arbOpportunity.ROI,
      priceUsd: arbOpportunity.buyPrice,
    });
  }

  ctx.state.record("billing-cycle", {
    billed: results.billed.length,
    paused: results.paused.length,
    arb: results.arbitrageExecuted.length,
  });

  results.timestamp = new Date().toISOString();
  await appendBillingLog(results);

  return results;
}

/** Append cycle results to data/billing-log.json (PROMPT 5). */
async function appendBillingLog(entry) {
  let log = [];
  try {
    log = JSON.parse(await readFile(BILLING_LOG_FILE, "utf8"));
  } catch {
    log = [];
  }
  log.push(entry);
  if (log.length > 500) log = log.slice(-500);
  await writeFile(BILLING_LOG_FILE, JSON.stringify(log, null, 2), "utf8");
}

/** Pipeline: create Stripe Checkout for a newly deployed store. */
async function setupBilling(ticket) {
  const ctx = getRuntime();
  const data = ticket.payload ?? ticket.data ?? {};
  const { storeId, ownerEmail, customerId } = data;

  const checkout = await ctx.cloud.stripe.createSubscriptionCheckout({
    email: ownerEmail,
    storeId,
    customerId,
  });
  const roi = storeMonthlyRoi({ planPriceCents: ctx.config.plan.priceCents });

  await updateClient(storeId, (c) => {
    c.checkoutUrl = checkout.url;
    c.checkoutSessionId = checkout.id;
    c.monthlyNetMajor = roi.netMajor;
  });

  ctx.logger.info(`Checkout ready for '${storeId}': ${checkout.url}`);
  const result = {
    type: "checkout-setup",
    storeId,
    checkoutUrl: checkout.url,
    checkoutSessionId: checkout.id,
    timestamp: new Date().toISOString(),
  };
  await appendBillingLog(result);
  return result;
}

async function updateClient(storeId, mutate) {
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

export async function initAgent() {
  const ctx = getRuntime();
  const handler = (event) => {
    ctx.tickets.create({
      kind: "billing:webhook",
      priority: "high",
      payload: { event },
    });
  };
  ctx.bus.on("stripe:webhook", handler);
  _webhookOff = () => ctx.bus.off("stripe:webhook", handler);
}

export async function shutdownAgent() {
  _webhookOff?.();
  _webhookOff = null;
}
