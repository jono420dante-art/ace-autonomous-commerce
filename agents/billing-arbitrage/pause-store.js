import { readFile, writeFile } from "node:fs/promises";
import { getRuntime } from "../../agent-core/runtime.js";

const CLIENTS_FILE = "data/clients.json";

/**
 * Pause a store by Vercel URL (or store id). Updates clients.json and, in live
 * mode, calls the Vercel API to disable the deployment.
 */
export async function pauseStore(vercelUrlOrId) {
  const ctx = getRuntime();
  const token = ctx.config.vercel.token;

  let clients = [];
  try {
    clients = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
  } catch {
    clients = [];
  }

  const client = clients.find(
    (c) =>
      c.vercelUrl === vercelUrlOrId ||
      c.url === vercelUrlOrId ||
      c.id === vercelUrlOrId ||
      c.storeId === vercelUrlOrId,
  );

  if (client) {
    client.status = "paused";
    client.pausedAt = new Date().toISOString();
    await writeFile(CLIENTS_FILE, JSON.stringify(clients, null, 2), "utf8");
  }

  if (ctx.config.mode === "dry-run" || !token) {
    ctx.logger.info(`[sim] paused store ${vercelUrlOrId}.`);
    return { paused: true, simulated: true, target: vercelUrlOrId };
  }

  try {
    const projectName = extractProjectName(client?.vercelUrl ?? vercelUrlOrId);
    const qs = ctx.config.vercel.teamId ? `?teamId=${ctx.config.vercel.teamId}` : "";
    await fetch(`https://api.vercel.com/v9/projects/${projectName}${qs}`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ paused: true }),
    });
    ctx.logger.info(`[vercel] paused project '${projectName}'.`);
  } catch (err) {
    ctx.logger.warn(`[vercel] pause API call failed (client still marked paused).`, err);
  }

  ctx.state.record("store-pause", { target: vercelUrlOrId });
  return { paused: true, simulated: false, target: vercelUrlOrId };
}

export async function setStorePaused(ctx, storeId, paused, reason = "") {
  let db = [];
  try {
    db = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
  } catch {
    db = [];
  }
  const client = db.find((c) => c.storeId === storeId || c.id === storeId);
  if (!client) {
    ctx.logger.warn(`[pause] Unknown store '${storeId}'.`);
    return null;
  }
  client.status = paused ? "paused" : "active";
  client.pausedReason = paused ? reason : null;
  await writeFile(CLIENTS_FILE, JSON.stringify(db, null, 2), "utf8");
  if (paused && client.vercelUrl) await pauseStore(client.vercelUrl);
  ctx.logger.info(`Store '${storeId}' ${paused ? "paused" : "resumed"}.`);
  return client;
}

function extractProjectName(url) {
  try {
    const host = new URL(url.startsWith("http") ? url : `https://${url}`).hostname;
    return host.split(".")[0] ?? url;
  } catch {
    return url;
  }
}
