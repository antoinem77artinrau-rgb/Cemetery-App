import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for browser code (photo uploads go straight to storage). */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
