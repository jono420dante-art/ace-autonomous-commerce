/**
 * Base class for every agent. Kept in its own module (with no imports back into
 * the engine) so agents can extend it without creating a circular import with
 * agent-core/index.js.
 *
 * The engine calls `tick()` each heartbeat; the default claims one matching
 * ticket and runs `handle()`. Override `tick()` for poll-driven agents.
 */
export class BaseAgent {
  id = "base";
  handles = [];

  constructor(ctx) {
    this.ctx = ctx;
    this.log = ctx.logger.child(this.constructor.name);
  }

  async init() {}
  async shutdown() {}

  async tick() {
    if (!this.handles.length) return false;
    const ticket = this.ctx.tickets.claimNext(this.id, this.handles);
    if (!ticket) return false;
    try {
      await this.handle(ticket);
      if (ticket.status === "in_progress") this.ctx.tickets.complete(ticket);
    } catch (err) {
      this.ctx.tickets.fail(ticket, err);
      this.ctx.bus.emit("agent:error", { agent: this.id, error: err });
    }
    return true;
  }

  async handle(_ticket) {}

  get live() {
    return this.ctx.config.mode === "live";
  }
}
