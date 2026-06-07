import { mkdir, readFile, writeFile } from "node:fs/promises";
import { processTicket } from "../../agent-core/ticket-system.js";
import { getRuntime } from "../../agent-core/runtime.js";
import { copyAndCustomizeStore } from "./template-generator.js";
import { createSupabaseProject } from "./supabase-setup.js";
import { deployToVercel } from "./vercel-deploy.js";
import { createStripeCustomer } from "./stripe-customer.js";

const CLIENTS_FILE = "data/clients.json";

/**
 * Store Deployment Agent — matches your execute() design:
 *   1. Copy templates/store-template → stores/{niche-product}
 *   2. Customize for niche + product
 *   3. Create Supabase project
 *   4. Deploy to Vercel
 *   5. Create Stripe customer
 *   6. Save client to data/clients.json
 *   7. Queue billing:setup + maintain:check
 */
export async function execute(ticket) {
  const ctx = getRuntime();
  const data = ticket.payload ?? ticket.data ?? {};

  const niche = data.niche ?? "general";
  const product = data.product ?? "store";
  const ROI = data.ROI ?? 0;
  const clientEmail =
    ticket.clientEmail ?? data.ownerEmail ?? `owner+${slug(niche)}@example.test`;

  const storeName = `${slug(niche)}-${slug(product)}`;
  ctx.logger.info(`Store Deployment Agent: ${ticket.action ?? ticket.kind} → '${storeName}'`);

  // 1–2. Copy template + customize
  await copyAndCustomizeStore(storeName, niche, product);

  // 3. Supabase
  const supabaseProject = await createSupabaseProject(storeName);

  // 4. Vercel
  const vercelUrl = await deployToVercel(storeName);

  // 5. Stripe
  const stripeCustomer = await createStripeCustomer(clientEmail, storeName);

  // 6. Persist client
  const client = {
    id: storeName,
    storeId: storeName,
    niche,
    product,
    ROI,
    vercelUrl,
    url: vercelUrl,
    supabaseProjectId: supabaseProject.id,
    stripeCustomerId: stripeCustomer.id,
    ownerEmail: clientEmail,
    status: "active",
    paid: false,
    createdAt: new Date().toISOString(),
  };
  await saveClient(client);

  ctx.state.incr("storesDeployed");
  ctx.state.record("deploy", { storeName, niche, product, vercelUrl });

  // 7. Downstream tickets
  processTicket("create", {
    action: "billing-arbitrage",
    kind: "billing:setup",
    priority: "high",
    parentId: ticket.id,
    payload: {
      storeId: storeName,
      ownerEmail: clientEmail,
      customerId: stripeCustomer.id,
    },
  });
  processTicket("create", {
    action: "self-maintain",
    kind: "maintain:check",
    priority: "low",
    parentId: ticket.id,
    payload: { target: storeName, url: vercelUrl },
  });

  return {
    storeName,
    vercelUrl,
    supabaseProjectId: supabaseProject.id,
    stripeCustomerId: stripeCustomer.id,
  };
}

async function saveClient(client) {
  let clients = [];
  try {
    clients = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
  } catch {
    clients = [];
  }
  const i = clients.findIndex((c) => c.id === client.id || c.storeId === client.storeId);
  if (i >= 0) clients[i] = client;
  else clients.push(client);
  await mkdir("data", { recursive: true });
  await writeFile(CLIENTS_FILE, JSON.stringify(clients, null, 2), "utf8");
}

function slug(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "store"
  );
}
