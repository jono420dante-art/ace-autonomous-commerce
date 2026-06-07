/**
 * ace deploy-store <niche> [--email owner@x.com]
 * Queues a store deployment for the given niche/name.
 */
export default {
  name: "deploy-store",
  usage: "deploy-store <niche> [--email <owner>]",
  describe: "Deploy a new store for a niche",
  enqueues: true,
  run(ctx, args, flags) {
    const niche = args.join(" ").trim();
    if (!niche) return { error: "usage: deploy-store <niche>" };
    const t = ctx.tickets.create({
      kind: "store:deploy",
      priority: "high",
      payload: { niche, ownerEmail: flags.email },
    });
    return { message: `queued store deploy ${t.id} for '${niche}'` };
  },
};
