import type { SupabaseClient } from "@supabase/supabase-js";

/** Photos are private. These make short-lived links for showing them. */
export async function signedUrls(supabase: SupabaseClient, paths: string[], seconds = 3600) {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {} as Record<string, string>;
  const { data } = await supabase.storage.from("photos").createSignedUrls(unique, seconds);
  const map: Record<string, string> = {};
  for (const d of data ?? []) if (d.signedUrl && d.path) map[d.path] = d.signedUrl;
  return map;
}
