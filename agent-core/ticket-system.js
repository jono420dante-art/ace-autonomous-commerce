import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

const PRIORITY_WEIGHT = { critical: 0, high: 1, normal: 2, low: 3 };

/** Map ticket kind → agent action type used by AgentLoop routing. */
export function kindToAction(kind) {
  if (!kind) return "self-maintain";
  if (kind.startsWith("research")) return "product-research";
  if (kind === "store:deploy") return "store-deployment";
  if (
    kind.startsWith("billing") ||
    kind === "store:pause" ||
    kind.startsWith("arb")
  ) {
    return "billing-arbitrage";
  }
  if (kind.startsWith("maintain")) return "self-maintain";
  return "self-maintain";
}

/**
 * Durable task queue backed by data/tickets.json.
 */
export class TicketSystem {
  constructor(filePath = "data/tickets.json", { bus, logger } = {}) {
    this.filePath = filePath;
    this.bus = bus;
    this.log = logger?.child("tickets");
    this.tickets = new Map();
    this._writeChain = Promise.resolve();
  }

  async init() {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const arr = JSON.parse(raw);
      this.tickets = new Map(arr.map((t) => [t.id, t]));
    } catch {
      this.tickets = new Map();
    }
    for (const t of this.tickets.values()) {
      if (t.status === "in_progress") {
        t.status = "queued";
        t.claimedBy = null;
        this._audit(t, "system", "Requeued after restart.", "warn");
      }
    }
    this._flush();
  }

  all() {
    return [...this.tickets.values()];
  }

  get(id) {
    return this.tickets.get(id);
  }

  create(input) {
    const now = new Date().toISOString();
    const ticket = {
      id: randomUUID().slice(0, 12),
      kind: input.kind,
      action: kindToAction(input.kind),
      status: "queued",
      priority: input.priority ?? "normal",
      payload: input.payload ?? {},
      result: null,
      claimedBy: null,
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      history: [],
      parentId: input.parentId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this._audit(ticket, "system", `Created '${ticket.kind}'.`, "info");
    this.tickets.set(ticket.id, ticket);
    this._flush();
    this.bus?.emit("ticket:created", ticket);
    return ticket;
  }

  /** Claim the highest-priority queued ticket (used by processTicket('get-next')). */
  getNext() {
    const candidate = this.all()
      .filter((t) => t.status === "queued")
      .sort((a, b) => {
        const p = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        return p !== 0 ? p : a.createdAt.localeCompare(b.createdAt);
      })[0];
    if (!candidate) return null;

    candidate.status = "in_progress";
    candidate.claimedBy = "agent-loop";
    candidate.attempts += 1;
    candidate.action = kindToAction(candidate.kind);
    this._touch(candidate);
    this._audit(candidate, "agent-loop", "Claimed.", "info");
    this._flush();
    this.bus?.emit("ticket:claimed", candidate);
    return candidate;
  }

  update(id, patch = {}) {
    const ticket = this.tickets.get(id);
    if (!ticket) return null;
    if (patch.status === "completed") patch.status = "done";
    Object.assign(ticket, patch);
    this._touch(ticket);
    this._audit(ticket, "agent-loop", `Updated → ${ticket.status}.`, "info");
    this._flush();
    if (ticket.status === "done") this.bus?.emit("ticket:completed", ticket);
    if (ticket.status === "failed") this.bus?.emit("ticket:failed", ticket);
    return ticket;
  }

  /** Requeue any in-progress tickets and clear transient loop memory. */
  resetContext() {
    for (const t of this.tickets.values()) {
      if (t.status === "in_progress") {
        t.status = "queued";
        t.claimedBy = null;
        this._audit(t, "system", "Reset context — requeued.", "warn");
      }
    }
    this._flush();
  }

  claimNext(agentId, kinds) {
    const candidate = this.all()
      .filter((t) => t.status === "queued" && kinds.includes(t.kind))
      .sort((a, b) => {
        const p = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        return p !== 0 ? p : a.createdAt.localeCompare(b.createdAt);
      })[0];
    if (!candidate) return null;

    candidate.status = "in_progress";
    candidate.claimedBy = agentId;
    candidate.attempts += 1;
    this._touch(candidate);
    this._audit(candidate, agentId, "Claimed.", "info");
    this._flush();
    this.bus?.emit("ticket:claimed", candidate);
    return candidate;
  }

  complete(ticket, message = "Completed.") {
    ticket.status = "done";
    this._touch(ticket);
    this._audit(ticket, ticket.claimedBy ?? "system", message, "info");
    this._flush();
    this.bus?.emit("ticket:completed", ticket);
  }

  fail(ticket, error) {
    const msg = error instanceof Error ? error.message : String(error);
    const exhausted = ticket.attempts >= ticket.maxAttempts;
    ticket.status = exhausted ? "failed" : "queued";
    const by = ticket.claimedBy ?? "system";
    ticket.claimedBy = null;
    this._touch(ticket);
    this._audit(
      ticket,
      by,
      exhausted
        ? `Failed permanently after ${ticket.attempts} attempt(s): ${msg}`
        : `Attempt ${ticket.attempts} failed, requeued: ${msg}`,
      "error",
    );
    this._flush();
    if (exhausted) this.bus?.emit("ticket:failed", ticket);
  }

  setStatus(ticket, status, note) {
    ticket.status = status;
    this._touch(ticket);
    if (note) this._audit(ticket, ticket.claimedBy ?? "system", note, "info");
    this._flush();
  }

  stats() {
    const base = { queued: 0, in_progress: 0, blocked: 0, done: 0, failed: 0 };
    for (const t of this.tickets.values()) base[t.status] += 1;
    return base;
  }

  _touch(ticket) {
    ticket.updatedAt = new Date().toISOString();
  }

  _audit(ticket, by, message, level) {
    ticket.history.push({ at: new Date().toISOString(), by, message, level });
  }

  _flush() {
    const snapshot = JSON.stringify(this.all(), null, 2);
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

let _system = null;

export function bindTicketSystem(system) {
  _system = system;
}

/** Map snippet-style action names → ticket kind. */
function normalizeCreateInput(input) {
  const action = input.action ?? input.kind;
  const kind =
    input.kind ??
    (action === "store-deployment"
      ? "store:deploy"
      : action === "product-research"
        ? "research:niche"
        : action === "billing-arbitrage"
          ? "billing:setup"
          : action === "self-maintain"
            ? "maintain:check"
            : action);
  const payload = input.payload ?? input.data ?? {};
  if (payload.action === "pause") {
    return {
      kind: "store:pause",
      priority: normalizePriority(input.priority),
      parentId: input.parentId,
      maxAttempts: input.maxAttempts,
      payload: { storeId: payload.storeId, reason: "manual" },
    };
  }

  return {
    kind,
    priority: normalizePriority(input.priority),
    parentId: input.parentId,
    maxAttempts: input.maxAttempts,
    payload,
  };
}

function normalizePriority(p) {
  if (p === "medium") return "normal";
  return p ?? "normal";
}

/**
 * @param {'get-next'|'update'|'reset-context'|'create'} op
 * @param {string|object} [id]  ticket id for update, OR create payload (2-arg form)
 * @param {object} [data]
 */
export function processTicket(op, id, data) {
  if (!_system) throw new Error("Ticket system not bound — start AgentLoop first.");
  switch (op) {
    case "get-next":
      return _system.getNext();
    case "update":
      return _system.update(id, data);
    case "reset-context":
      _system.resetContext();
      return { ok: true };
    case "create": {
      const input =
        typeof id === "object" && id !== null && data === undefined
          ? normalizeCreateInput(id)
          : normalizeCreateInput(data ?? {});
      return _system.create(input);
    }
    default:
      throw new Error(`Unknown processTicket op: ${op}`);
  }
}
