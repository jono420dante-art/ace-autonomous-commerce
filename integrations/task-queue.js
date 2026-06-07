/**
 * Actionable task queue — driven by arbitrage signals, deploys, and user requests.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { processTicket } from "../agent-core/ticket-system.js";
import { runTool } from "./tools-registry.js";
import { scanAll } from "./universal-arbitrage.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TASKS_FILE = join(__dirname, "..", "data", "tasks.json");

async function readTasks() {
  try {
    return JSON.parse(await readFile(TASKS_FILE, "utf8"));
  } catch {
    return [];
  }
}

async function writeTasks(tasks) {
  await mkdir(dirname(TASKS_FILE), { recursive: true });
  await writeFile(TASKS_FILE, JSON.stringify(tasks, null, 2), "utf8");
}

export async function listTasks() {
  return readTasks();
}

export async function createTask({ title, type, toolId, payload = {}, priority = "normal" }) {
  const tasks = await readTasks();
  const task = {
    id: `task-${Date.now()}`,
    title,
    type: type || toolId || "manual",
    toolId,
    payload,
    priority,
    status: "queued",
    createdAt: new Date().toISOString(),
  };
  tasks.unshift(task);
  await writeTasks(tasks.slice(0, 100));
  return task;
}

export async function runTask(taskId) {
  const tasks = await readTasks();
  const idx = tasks.findIndex((t) => t.id === taskId);
  if (idx < 0) return { ok: false, error: "Task not found" };

  tasks[idx].status = "running";
  tasks[idx].startedAt = new Date().toISOString();
  await writeTasks(tasks);

  let result;
  try {
    if (tasks[idx].toolId) {
      result = await runTool(tasks[idx].toolId, tasks[idx].payload);
    } else if (tasks[idx].type) {
      const ticket = processTicket("create", {
        kind: tasks[idx].type,
        priority: tasks[idx].priority,
        payload: tasks[idx].payload,
      });
      result = { ok: true, ticket };
    } else {
      result = { ok: false, error: "No tool or type" };
    }
    tasks[idx].status = result.ok ? "done" : "failed";
    tasks[idx].result = result;
  } catch (err) {
    tasks[idx].status = "failed";
    tasks[idx].result = { error: err.message };
    result = { ok: false, error: err.message };
  }

  tasks[idx].completedAt = new Date().toISOString();
  await writeTasks(tasks);
  return { ok: result?.ok !== false, task: tasks[idx], result };
}

/** Auto-generate tasks from hot arbitrage signals. */
export async function generateTasksFromSignals() {
  const scan = await scanAll({ minRoi: 1 });
  const hot = scan.opportunities.filter((o) => o.signal === "hot");
  const created = [];

  for (const opp of hot.slice(0, 5)) {
    let toolId = "scan-arbitrage";
    let title = `Review ${opp.pair} (${opp.roi}% ROI)`;

    if (opp.type === "retail" && opp.roi >= 50) {
      toolId = "deploy-store";
      title = `Deploy store: ${opp.pair} (${opp.roi}% ROI)`;
    } else if (opp.type === "crypto") {
      toolId = "execute-arb";
      title = `Crypto arb: ${opp.pair} ${opp.roi}% spread`;
    } else if (opp.type === "marketplace") {
      toolId = "sync-all";
      title = `Cross-list ${opp.pair}: ${opp.buy} → ${opp.sell}`;
    }

    const task = await createTask({
      title,
      type: opp.type,
      toolId,
      payload: { opportunityId: opp.id, ...opp },
      priority: opp.signal === "hot" ? "high" : "normal",
    });
    created.push(task);
  }

  return { created: created.length, tasks: created };
}
