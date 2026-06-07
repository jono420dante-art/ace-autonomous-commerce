import { execSync } from "node:child_process";
import { join } from "node:path";
import { getRuntime } from "../../agent-core/runtime.js";

const STORES_ROOT = "stores";

/**
 * Deploy stores/{storeName} to Vercel.
 * Live: runs `vercel --prod` CLI when VERCEL_TOKEN is set.
 * Dry-run: returns a simulated URL (no CLI call).
 */
export async function deployToVercel(storeName) {
  const ctx = getRuntime();
  const token = ctx.config.vercel.token;
  const cwd = join(STORES_ROOT, storeName);

  if (ctx.config.mode === "dry-run" || !token) {
    ctx.logger.info(`[vercel] Simulating deploy for '${storeName}'.`);
    return `https://${storeName}.sim.vercel.app`;
  }

  try {
    execSync(`npx vercel --prod --yes --token=${token}`, {
      cwd,
      stdio: "pipe",
      env: { ...process.env, VERCEL_TOKEN: token },
    });
    return `https://${storeName}.vercel.app`;
  } catch (err) {
    ctx.logger.warn(`[vercel] CLI deploy failed; using API fallback.`, err?.message);
    const result = await ctx.cloud.vercel.deploy({ name: storeName, files: [] });
    return result.url ?? `https://${storeName}.vercel.app`;
  }
}
