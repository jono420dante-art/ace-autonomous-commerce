/**
 * ace research-niche [niche]
 * Queues a product-research scan. With no niche, the agent auto-selects one.
 */
export default {
  name: "research-niche",
  usage: "research-niche [niche]",
  describe: "Research a niche (auto-selects if omitted)",
  enqueues: true,
  run(ctx, args) {
    const niche = args.join(" ").trim() || undefined;
    const t = ctx.tickets.create({
      kind: "research:niche",
      priority: "normal",
      payload: { niche },
    });
    return { message: `queued research ${t.id}${niche ? ` for '${niche}'` : " (auto-niche)"}` };
  },
};
