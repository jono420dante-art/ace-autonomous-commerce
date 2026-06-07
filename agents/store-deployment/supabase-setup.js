import { getRuntime } from "../../agent-core/runtime.js";

const BASE_SCHEMA = `
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  price_cents integer not null,
  image_url text,
  created_at timestamptz default now()
);
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  total_cents integer not null,
  status text default 'pending',
  created_at timestamptz default now()
);
`;

/**
 * Create a Supabase project for the store via the Management API.
 * Simulated in dry-run or when no access token is configured.
 */
export async function createSupabaseProject(storeName) {
  const ctx = getRuntime();
  const { supabase, mode } = ctx.config;
  const token = supabase.accessToken;
  const orgRef = process.env.SUPABASE_ORG_REF || "";

  if (mode === "dry-run" || !token) {
    ctx.logger.info(`[supabase] Simulating project for '${storeName}'.`);
    return {
      id: `sim_${storeName}`,
      name: storeName,
      databaseUrl: `postgres://sim/${storeName}`,
      simulated: true,
    };
  }

  const res = await fetch("https://api.supabase.com/v1/projects", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      name: storeName,
      organization_id: orgRef,
      region: process.env.SUPABASE_REGION || "us-east-1",
      plan: "free",
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    ctx.logger.warn(`[supabase] Live create failed (${res.status}); falling back to sim.`, text);
    return {
      id: `sim_${storeName}`,
      name: storeName,
      databaseUrl: `postgres://sim/${storeName}`,
      simulated: true,
      error: text,
    };
  }

  const project = await res.json();
  await ctx.cloud.supabase.runSql(BASE_SCHEMA);
  return {
    id: project.id ?? project.ref ?? storeName,
    name: project.name ?? storeName,
    databaseUrl: project.database?.host ?? ctx.config.supabase.url,
    simulated: false,
  };
}
