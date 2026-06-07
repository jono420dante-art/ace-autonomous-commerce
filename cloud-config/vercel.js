/**
 * Vercel API wrapper. In dry-run mode (or with no token) it returns simulated
 * results so deploy flows are testable without real infrastructure.
 */
export class VercelClient {
  constructor(config, logger) {
    this.cfg = config.vercel;
    this.mode = config.mode;
    this.log = logger?.child("vercel");
  }

  get configured() {
    return Boolean(this.cfg.token);
  }

  _simulated() {
    return this.mode === "dry-run" || !this.configured;
  }

  /** @param {{ name: string, files?: Array<{ file: string, data: string }> }} req */
  async deploy(req) {
    if (this._simulated()) {
      this.log?.info(`[sim] deploy '${req.name}'.`);
      return {
        id: `dpl_sim_${req.name}`,
        url: `https://${req.name}.sim.vercel.app`,
        readyState: "READY",
        simulated: true,
      };
    }

    const body = {
      name: req.name,
      files: req.files ?? [],
      projectSettings: { framework: "nextjs" },
      target: "production",
    };
    const qs = this.cfg.teamId ? `?teamId=${this.cfg.teamId}` : "";
    const res = await fetch(`https://api.vercel.com/v13/deployments${qs}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.cfg.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Vercel deploy failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return {
      id: data.id,
      url: data.url ? `https://${data.url}` : null,
      readyState: data.readyState ?? "QUEUED",
      simulated: false,
    };
  }

  async getDeployment(id) {
    if (this._simulated()) return { id, readyState: "READY", simulated: true };
    const qs = this.cfg.teamId ? `?teamId=${this.cfg.teamId}` : "";
    const res = await fetch(`https://api.vercel.com/v13/deployments/${id}${qs}`, {
      headers: { authorization: `Bearer ${this.cfg.token}` },
    });
    if (!res.ok) throw new Error(`Vercel get failed: ${res.status}`);
    return res.json();
  }
}
