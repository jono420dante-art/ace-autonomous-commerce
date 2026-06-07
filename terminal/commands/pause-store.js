/**
 * ace pause-store <storeId> [--reason "..."]
 * Queues a pause for a store (e.g. when a subscription lapses).
 */
export default {
  name: "pause-store",
  usage: "pause-store <storeId> [--reason <text>]",
  describe: "Pause a store",
  enqueues: true,
  run(ctx, args, flags) {
    const storeId = args[0];
    if (!storeId) return { error: "usage: pause-store <storeId>" };
    const t = ctx.tickets.create({
      kind: "store:pause",
      priority: "high",
      payload: { storeId, reason: typeof flags.reason === "string" ? flags.reason : "manual" },
    });
    return { message: `queued pause ${t.id} for '${storeId}'` };
  },
};
