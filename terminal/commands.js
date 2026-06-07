import deployStore from "./commands/deploy-store.js";
import researchNiche from "./commands/research-niche.js";
import executeArb from "./commands/execute-arb.js";
import listClients from "./commands/list-clients.js";
import pauseStore from "./commands/pause-store.js";

/**
 * Command registry. Each command module exports:
 *   { name, usage, describe, enqueues, run(ctx, args, flags) -> { message?, error? } }
 */
export const COMMANDS = Object.fromEntries(
  [deployStore, researchNiche, executeArb, listClients, pauseStore].map((c) => [c.name, c]),
);

export function helpText() {
  const lines = Object.values(COMMANDS).map(
    (c) => `  ${c.usage.padEnd(48)} ${c.describe}`,
  );
  return [
    "ACE commands:",
    ...lines,
    "  status                                           show mode + ticket counts",
    "  help                                             show this help",
    "  quit | exit                                      stop and exit (interactive)",
  ].join("\n");
}
