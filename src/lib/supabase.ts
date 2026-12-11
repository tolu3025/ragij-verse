import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://blmnrwzdchwjfxzrajpu.supabase.co";

let browserClient: SupabaseClient | null = null;

/** Browser-safe Supabase client (returns null cleanly if anon key is not yet configured). */
export function getSupabaseBrowser(): SupabaseClient | null {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !anonKey) return null;
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return browserClient;
}

/** Server-side Supabase client for Next.js API routes & Server Components (Vercel-safe). */
export function getSupabaseServer(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
