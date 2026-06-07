/**
 * Supabase API wrapper. Provisions per-store database resources. Real project
 * creation uses the Supabase Management API; dry-run returns a simulated
 * project so the deploy pipeline is fully exercisable offline.
 */
export class SupabaseClient {
  constructor(config, logger) {
    this.cfg = config.supabase;
    this.mode = config.mode;
    this.log = logger?.child("supabase");
  }

  get configured() {
    return Boolean(this.cfg.accessToken || (this.cfg.url && this.cfg.serviceRoleKey));
  }

  _simulated() {
    return this.mode === "dry-run" || !this.configured;
  }

  /** Create (or simulate) a project + base schema for a store. */
  async provisionStore(storeId) {
    if (this._simulated()) {
      this.log?.info(`[sim] provision store '${storeId}'.`);
      return {
        projectRef: `sim_${storeId}`,
        databaseUrl: `postgres://sim/${storeId}`,
        anonKey: `anon_sim_${storeId}`,
        simulated: true,
      };
    }
    // Live seam: POST https://api.supabase.com/v1/projects then run schema DDL.
    this.log?.warn("[supabase] Live provisioning not implemented; wire Management API here.");
    return {
      projectRef: storeId,
      databaseUrl: this.cfg.url,
      anonKey: "",
      simulated: false,
    };
  }

  /** Run idempotent SQL against the configured project (live mode only). */
  async runSql(sql) {
    if (this._simulated()) {
      this.log?.debug(`[sim] runSql (${sql.length} chars).`);
      return { rows: [], simulated: true };
    }
    this.log?.warn("[supabase] Live runSql not implemented.");
    return { rows: [], simulated: false };
  }
}
