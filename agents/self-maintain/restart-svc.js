import { execSync } from "node:child_process";
import { getRuntime } from "../../agent-core/runtime.js";

const SERVICE_MAP = {
  store: "agents/store-deployment/index.js",
  billing: "agents/billing-arbitrage/index.js",
  research: "agents/product-research/index.js",
};

/**
 * Check whether a named ACE service is healthy.
 * Live: `pm2 status {service}`. Dry-run: syntax-check the agent entry file.
 */
export function checkServiceHealth(service) {
  const ctx = getRuntime();

  if (ctx.config.mode === "dry-run") {
    const entry = SERVICE_MAP[service];
    if (!entry) return true;
    try {
      execSync(`${process.execPath} --check ${entry}`, { stdio: "pipe" });
      return true;
    } catch {
      return false;
    }
  }

  try {
    execSync(`pm2 status ${service}`, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Restart a service via pm2 (live) or simulate (dry-run).
 */
export function restartService(service) {
  const ctx = getRuntime();
  ctx.logger.info(`[restart] Restarting '${service}'.`);

  if (ctx.config.mode === "dry-run") {
    ctx.logger.info(`[sim] pm2 restart ${service}`);
    ctx.state.record("restart", { service, simulated: true });
    return { service, ok: true, simulated: true };
  }

  try {
    execSync(`pm2 restart ${service}`, { stdio: "pipe" });
    ctx.logger.info(`Restarted ${service}`);
    ctx.state.record("restart", { service, simulated: false });
    return { service, ok: true, simulated: false };
  } catch (err) {
    ctx.logger.warn(`[restart] pm2 restart failed for '${service}'`, err?.message);
    return { service, ok: false, error: String(err) };
  }
}

/** Legacy ctx-based restart (hetzner / vercel seam). */
export async function restartServiceLegacy(ctx, { target, kind = "service" }) {
  if (SERVICE_MAP[target]) return restartService(target);
  ctx.logger.info(`[restart] Legacy restart ${kind} '${target}'.`);
  if (ctx.config.mode !== "live") {
    return { target, kind, ok: true, simulated: true };
  }
  return { target, kind, ok: false, error: "not mapped" };
}
