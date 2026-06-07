import { readFile } from "node:fs/promises";

const CLIENTS_FILE = "data/clients.json";

/**
 * ace list-clients
 * Prints the client/store database (read-only, no tickets enqueued).
 */
export default {
  name: "list-clients",
  usage: "list-clients",
  describe: "List deployed stores / clients",
  enqueues: false,
  async run() {
    let db = [];
    try {
      db = JSON.parse(await readFile(CLIENTS_FILE, "utf8"));
    } catch {
      db = [];
    }
    if (!db.length) return { message: "no clients yet." };
    const rows = db.map(
      (c) =>
        `  ${c.id ?? c.storeId}  [${c.status}]  ROI=${c.ROI ?? "?"}%  ${c.vercelUrl ?? c.url ?? ""}`,
    );
    return { message: `clients (${db.length}):\n${rows.join("\n")}` };
  },
};
