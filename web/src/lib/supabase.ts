// Browser-only Supabase client used for auth. Data goes through the Rust core.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { setTokenProvider } from "./api";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "public-anon-key",
      { auth: { persistSession: true, autoRefreshToken: true } },
    );
    setTokenProvider(async () => (await client!.auth.getSession()).data.session?.access_token ?? null);
  }
  return client;
}
