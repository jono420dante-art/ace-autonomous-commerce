import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const COLORS = { debug: "\x1b[90m", info: "\x1b[36m", warn: "\x1b[33m", error: "\x1b[31m" };
const RESET = "\x1b[0m";

const LOG_FILE = "data/logs/agent-actions.log";

/**
 * Tiny dependency-free logger. Writes coloured lines to the console and appends
 * structured lines to data/logs/agent-actions.log (consumed by log-analyzer).
 */
export class Logger {
  /** @param {keyof typeof LEVELS} threshold @param {string} scope */
  constructor(threshold = "info", scope = "ace") {
    this.threshold = threshold;
    this.scope = scope;
  }

  child(scope) {
    return new Logger(this.threshold, `${this.scope}:${scope}`);
  }

  /** @param {keyof typeof LEVELS} level */
  _write(level, msg, meta) {
    if (LEVELS[level] < LEVELS[this.threshold]) return;
    const ts = new Date().toISOString();
    const metaStr = meta === undefined ? "" : " " + safeStringify(meta);
    const line = `${ts} [${level.toUpperCase()}] (${this.scope}) ${msg}${metaStr}`;
    console.log(`${COLORS[level]}${line}${RESET}`);
    void persist(line);
  }

  debug(msg, meta) { this._write("debug", msg, meta); }
  info(msg, meta) { this._write("info", msg, meta); }
  warn(msg, meta) { this._write("warn", msg, meta); }
  error(msg, meta) { this._write("error", msg, meta); }
}

async function persist(line) {
  try {
    await mkdir(dirname(LOG_FILE), { recursive: true });
    await appendFile(LOG_FILE, line + "\n", "utf8");
  } catch {
    /* logging must never throw */
  }
}

function safeStringify(value) {
  try {
    if (value instanceof Error) return JSON.stringify({ name: value.name, message: value.message });
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
