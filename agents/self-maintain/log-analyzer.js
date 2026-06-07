import { readFile } from "node:fs/promises";

const LOG_FILE = "data/logs/agent-actions.log";

/**
 * Parse agent-actions.log for error lines (matches your analyzeLogs format).
 *
 * @returns {Promise<Array<{ message: string, raw?: string }>>}
 */
export async function analyzeLogErrors() {
  let logs = "";
  try {
    logs = await readFile(LOG_FILE, "utf8");
  } catch {
    return [];
  }

  return logs
    .split(/\r?\n/)
    .filter((line) => line.includes("ERROR") || line.includes("❌") || line.includes("[ERROR]"))
    .map((e) => {
      const match = e.match(/ERROR[:\]]\s*(.+)/i);
      return { message: match ? match[1].trim() : e.trim(), raw: e };
    });
}

/** Summary stats for idle scan / heal diagnostics. */
export async function analyzeLogs({ tailLines = 500 } = {}) {
  let lines = [];
  try {
    const raw = await readFile(LOG_FILE, "utf8");
    lines = raw.split(/\r?\n/).filter(Boolean).slice(-tailLines);
  } catch {
    return { errors: 0, warns: 0, recentErrors: [], total: 0, logErrors: [] };
  }

  let errors = 0;
  let warns = 0;
  const recentErrors = [];
  for (const line of lines) {
    if (line.includes("[ERROR]") || line.includes("ERROR")) {
      errors++;
      if (recentErrors.length < 10) recentErrors.push(line);
    } else if (line.includes("[WARN]")) {
      warns++;
    }
  }

  const logErrors = await analyzeLogErrors();
  return { errors, warns, recentErrors, total: lines.length, logErrors };
}
