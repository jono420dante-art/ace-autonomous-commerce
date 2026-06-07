/**
 * Hetzner Cloud API wrapper — used by self-maintain to restart/reboot the agent
 * host if needed. Dry-run returns simulated results.
 */
export class HetznerClient {
  constructor(config, logger) {
    this.cfg = config.hetzner;
    this.mode = config.mode;
    this.log = logger?.child("hetzner");
  }

  get configured() {
    return Boolean(this.cfg.apiToken);
  }

  _simulated() {
    return this.mode === "dry-run" || !this.configured;
  }

  async _api(path, method = "GET", body) {
    const res = await fetch(`https://api.hetzner.cloud/v1${path}`, {
      method,
      headers: {
        authorization: `Bearer ${this.cfg.apiToken}`,
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Hetzner ${path} failed: ${res.status} ${await res.text()}`);
    return res.json();
  }

  async listServers() {
    if (this._simulated()) {
      this.log?.info("[sim] list servers.");
      return [{ id: 1, name: "ace-agent-sim", status: "running", simulated: true }];
    }
    const data = await this._api("/servers");
    return data.servers ?? [];
  }

  async rebootServer(serverId) {
    if (this._simulated()) {
      this.log?.warn(`[sim] reboot server ${serverId}.`);
      return { action: "reboot", serverId, status: "success", simulated: true };
    }
    return this._api(`/servers/${serverId}/actions/reboot`, "POST");
  }
}
