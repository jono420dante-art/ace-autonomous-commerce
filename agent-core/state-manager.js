import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export class StateManager {
  constructor(filePath = "data/state.json", { historyLimit = 500 } = {}) {
    this.filePath = filePath;
    this.historyLimit = historyLimit;
    this.state = { memory: {}, history: [], counters: {} };
    this._writeChain = Promise.resolve();
  }

  async load() {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      this.state = {
        memory: parsed.memory ?? {},
        history: parsed.history ?? [],
        counters: parsed.counters ?? {},
      };
    } catch {
      this.state = { memory: {}, history: [], counters: {} };
    }
  }

  get(key, fallback = undefined) {
    return key in this.state.memory ? this.state.memory[key] : fallback;
  }

  set(key, value) {
    this.state.memory[key] = value;
    this._flush();
  }

  incr(key, by = 1) {
    this.state.counters[key] = (this.state.counters[key] ?? 0) + by;
    this._flush();
    return this.state.counters[key];
  }

  record(type, data = {}) {
    this.state.history.push({ at: new Date().toISOString(), type, ...data });
    if (this.state.history.length > this.historyLimit) {
      this.state.history = this.state.history.slice(-this.historyLimit);
    }
    this._flush();
  }

  recent(type, n = 10) {
    const items = type
      ? this.state.history.filter((h) => h.type === type)
      : this.state.history;
    return items.slice(-n);
  }

  snapshot() {
    return structuredClone(this.state);
  }

  _flush() {
    const snapshot = JSON.stringify(this.state, null, 2);
    this._writeChain = this._writeChain.then(async () => {
      await mkdir(dirname(this.filePath), { recursive: true });
      await writeFile(this.filePath, snapshot, "utf8");
    });
  }

  async flush() {
    await this._writeChain;
  }
}

/* ── Functional API (matches AgentLoop snippet) ─────────────────────────── */

let _state = null;

export function bindStateManager(manager) {
  _state = manager;
}

/** Append a loop event to persistent history. */
export function logState(entry) {
  if (!_state) throw new Error("State manager not bound.");
  const ts = entry.timestamp instanceof Date ? entry.timestamp.toISOString() : new Date().toISOString();
  _state.record("loop", { ...entry, timestamp: ts });
  _state.incr("loopTicks");
}

/** Return the full state snapshot (memory + history + counters). */
export function getState() {
  if (!_state) throw new Error("State manager not bound.");
  return _state.snapshot();
}
