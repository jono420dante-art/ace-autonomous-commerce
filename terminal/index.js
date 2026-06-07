#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { Command } from "commander";
import agentLoop from "../agent-core/index.js";
import { processTicket } from "../agent-core/ticket-system.js";

const program = new Command();

program
  .name("ace")
  .description("Autonomous Commerce Engine CLI")
  .version("1.0.0");

/** Boot runtime, enqueue a ticket, drain the queue, then stop. */
async function enqueueAndRun(ticketInput, label) {
  const { engine, ctx } = await agentLoop.boot();
  const ticket = processTicket("create", ticketInput);
  console.log(`✅ Ticket ${ticket.id} created — agent will ${label}`);
  await engine.start();
  const idle = await engine.waitUntilIdle({ timeoutMs: 60_000 });
  if (!idle) console.warn("⚠️ Timed out waiting for queue to drain.");
  console.log("tickets:", JSON.stringify(ctx.tickets.stats()));
  await engine.stop("cli-done");
  return ticket;
}

// deploy-store <store-name> <niche>
program
  .command("deploy-store")
  .description("Deploy a new e-commerce store")
  .argument("<store-name>", "Name of the store / product")
  .argument("<niche>", "Niche (e.g., vapes, hoodies)")
  .action(async (storeName, niche) => {
    console.log(`🚀 Deploying store: ${storeName} (${niche})`);
    await enqueueAndRun(
      {
        action: "store-deployment",
        kind: "store:deploy",
        priority: "high",
        data: { storeName, niche, product: storeName },
      },
      "deploy",
    );
  });

// research-niche
program
  .command("research-niche")
  .description("Research trending niches + arbitrage opportunities")
  .action(async () => {
    console.log("🔍 Researching niches...");
    await enqueueAndRun(
      {
        action: "product-research",
        kind: "research:niche",
        priority: "medium",
      },
      "research",
    );
  });

// execute-arb
program
  .command("execute-arb")
  .description("Execute crypto arbitrage opportunity (billing cycle)")
  .action(async () => {
    console.log("⚡ Executing arbitrage...");
    await enqueueAndRun(
      {
        action: "billing-arbitrage",
        kind: "billing:cycle",
        priority: "high",
      },
      "execute billing + arb",
    );
  });

// list-clients
program
  .command("list-clients")
  .description("List all active clients")
  .action(async () => {
    let clients = [];
    try {
      clients = JSON.parse(await readFile("data/clients.json", "utf8"));
    } catch {
      clients = [];
    }
    console.log("📋 Active Clients:");
    if (!clients.length) {
      console.log("  (none yet)");
      return;
    }
    for (const c of clients) {
      console.log(`  - ${c.id ?? c.storeId}: ${c.vercelUrl ?? c.url ?? ""} (${c.status})`);
    }
  });

// pause-store <store-id>
program
  .command("pause-store")
  .description("Pause a client store")
  .argument("<store-id>", "ID of the store")
  .action(async (storeId) => {
    console.log(`⚠️ Pausing store: ${storeId}`);
    await enqueueAndRun(
      {
        action: "billing-arbitrage",
        kind: "store:pause",
        priority: "high",
        data: { action: "pause", storeId },
      },
      "pause",
    );
  });

// start — run agent loop until Ctrl+C
program
  .command("start")
  .description("Start the agent loop manually")
  .action(async () => {
    console.log("🚀 Starting ACE Agent Loop...");
    await agentLoop.start();
    process.on("SIGINT", async () => {
      console.log("\n🛑 Stopping ACE Agent Loop...");
      await agentLoop.stop();
      process.exit(0);
    });
  });

// stop
program
  .command("stop")
  .description("Stop the agent loop")
  .action(async () => {
    console.log("🛑 Stopping ACE Agent Loop...");
    await agentLoop.stop();
  });

// status (bonus)
program
  .command("status")
  .description("Show ticket queue stats")
  .action(async () => {
    const { ctx } = await agentLoop.boot();
    console.log(`mode=${ctx.config.mode} tickets=${JSON.stringify(ctx.tickets.stats())}`);
  });

program.parseAsync(process.argv).catch((err) => {
  console.error("Fatal CLI error:", err);
  process.exit(1);
});
