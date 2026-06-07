import { getRuntime } from "../../agent-core/runtime.js";
import { runTests } from "./test-runner.js";
import { fixBrokenCode } from "./fix-broken.js";
import { checkServiceHealth, restartService } from "./restart-svc.js";
import { analyzeLogErrors, analyzeLogs } from "./log-analyzer.js";

const SERVICES = ["store", "billing", "research"];
let _failedOff = null;

/**
 * Self-Maintain Agent — matches your batch execute() design:
 *   1. Run tests (npm test → syntax-check fallback)
 *   2. AI fix if tests fail → writes fix-applied.js
 *   3. Health-check store / billing / research → pm2 restart if down
 *   4. Analyze logs for ERROR lines
 *
 * Pipeline tickets:
 *   maintain:check — HTTP probe a deployed store URL
 *   maintain:heal  — full maintenance cycle for a target
 */
export async function execute(ticket) {
  const ctx = getRuntime();
  ctx.logger.info(`Self-Maintain Agent: ${ticket.action ?? ticket.kind}`);

  if (ticket.kind === "maintain:check") {
    return checkDeployedStore(ticket);
  }
  if (ticket.kind === "maintain:heal") {
    return runMaintenanceCycle(ticket.payload?.target);
  }
  return runMaintenanceCycle();
}

/** Your full self-heal cycle. */
async function runMaintenanceCycle(target) {
  const ctx = getRuntime();
  const results = {
    testsRan: [],
    fixesApplied: [],
    servicesRestarted: [],
    logErrors: [],
    target: target ?? "all",
  };

  // 1. Run all tests
  const testResult = runTests();
  results.testsRan.push(testResult);

  // 2. If tests fail → AI fix
  if (!testResult.passed) {
    const fix = await fixBrokenCode(testResult.errors);
    results.fixesApplied.push(fix);
  }

  // 3. Service health → restart if crashed
  for (const service of SERVICES) {
    const healthy = checkServiceHealth(service);
    if (!healthy) {
      restartService(service);
      results.servicesRestarted.push(service);
    }
  }

  // 4. Analyze logs
  const logErrors = await analyzeLogErrors();
  results.logErrors = logErrors;
  for (const error of logErrors.slice(0, 10)) {
    ctx.logger.warn(`Log error: ${error.message}`);
  }

  ctx.state.record("maintain-cycle", {
    testsPassed: testResult.passed,
    fixes: results.fixesApplied.length,
    restarts: results.servicesRestarted.length,
    logErrorCount: logErrors.length,
  });
  ctx.state.incr("healsRun");

  return results;
}

/** Pipeline: quick health check on a deployed store URL. */
async function checkDeployedStore(ticket) {
  const ctx = getRuntime();
  const { target, url } = ticket.payload ?? ticket.data ?? {};
  const healthy = await probeUrl(url);

  if (healthy) {
    return { target, healthy: true };
  }

  ctx.logger.warn(`Unhealthy '${target}', queueing heal.`);
  ctx.tickets.create({
    kind: "maintain:heal",
    priority: "high",
    parentId: ticket.id,
    payload: { target, reason: "Health probe failed.", url },
  });
  return { target, healthy: false, healQueued: true };
}

async function probeUrl(url) {
  const ctx = getRuntime();
  if (!url || url.includes(".sim.") || ctx.config.mode !== "live") return true;
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

/** Idle: scan logs and queue heal if error spike. */
export async function runIdle() {
  const ctx = getRuntime();
  const logs = await analyzeLogs({ tailLines: 200 });
  if (logs.errors >= 10) {
    ctx.logger.warn(`High error rate (${logs.errors}); queueing self-heal.`);
    ctx.tickets.create({
      kind: "maintain:heal",
      priority: "high",
      payload: { target: "agent-core", reason: `Error spike (${logs.errors}).` },
    });
  }
}

export async function initAgent() {
  const ctx = getRuntime();
  const handler = (failed) => {
    if (failed.kind === "maintain:heal") return;
    ctx.tickets.create({
      kind: "maintain:heal",
      priority: "critical",
      payload: {
        target: failed.kind,
        reason: `Ticket ${failed.id} (${failed.kind}) failed permanently.`,
        failedTicketId: failed.id,
      },
    });
  };
  ctx.bus.on("ticket:failed", handler);
  _failedOff = () => ctx.bus.off("ticket:failed", handler);
}

export async function shutdownAgent() {
  _failedOff?.();
  _failedOff = null;
}
