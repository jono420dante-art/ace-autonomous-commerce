/**
 * ace execute-arb <coin> --buy <price> --sell <price> [--qty <n>] [--confirm <operator>]
 *
 * Queues a crypto arbitrage request. By default this is PLAN-ONLY: it computes
 * an after-fees ROI estimate and does NOT move funds. Real execution additionally
 * requires `--confirm <operator>` AND CRYPTO_ARB_AUTO_EXECUTE=true in the env —
 * and even then no live trading venue is wired in (by design). This keeps a
 * human firmly in the loop for anything touching money.
 */
export default {
  name: "execute-arb",
  usage: "execute-arb <coin> --buy <price> --sell <price> [--qty <n>] [--confirm <operator>]",
  describe: "Plan (and, if explicitly confirmed, attempt) a crypto arb",
  enqueues: true,
  run(ctx, args, flags) {
    const coin = args[0];
    const buyPrice = Number(flags.buy);
    const sellPrice = Number(flags.sell);
    if (!coin || !buyPrice || !sellPrice) {
      return { error: "usage: execute-arb <coin> --buy <price> --sell <price>" };
    }
    const t = ctx.tickets.create({
      kind: "arb:execute",
      priority: "normal",
      payload: {
        coin,
        buyPrice,
        sellPrice,
        quantity: Number(flags.qty) || 1,
        confirmedBy: typeof flags.confirm === "string" ? flags.confirm : undefined,
      },
    });
    const mode = flags.confirm ? "confirmed (will still refuse unless autoExecute)" : "PLAN-ONLY";
    return { message: `queued arb ${t.id} for ${coin} [${mode}]` };
  },
};
