import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;

/** Fetch products; falls back to demo data when Supabase isn't configured. */
export async function getProducts() {
  if (!supabase) {
    return [
      { id: "demo-1", title: "{{STORE_NAME}} Starter", price_cents: 2999, image_url: null },
      { id: "demo-2", title: "{{STORE_NAME}} Pro", price_cents: 4999, image_url: null },
      { id: "demo-3", title: "{{STORE_NAME}} Bundle", price_cents: 8999, image_url: null },
    ];
  }
  const { data, error } = await supabase.from("products").select("*").order("created_at");
  if (error) return [];
  return data ?? [];
}
