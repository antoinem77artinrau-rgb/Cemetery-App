import { NextResponse } from "next/server";
import { requireCemetery } from "@/lib/cemetery";
import { buildCsv, EXPORTS, zipName } from "@/lib/export";
import { slugify } from "@/lib/format";

/**
 * Gives the browser everything it needs to build the full-backup zip:
 * all CSV files plus short-lived download links for every photo. The zip is
 * assembled in the browser so even very large photo collections never hit
 * the web host's size limits.
 */
export async function GET() {
  const { supabase, cemetery } = await requireCemetery();

  const paths: string[] = [];
  for (const table of ["ledger_pages", "plot_photos"] as const) {
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from(table).select("image_path").eq("cemetery_id", cemetery.id).range(from, from + 999);
      paths.push(...(data ?? []).map((d) => d.image_path as string));
      if (!data || data.length < 1000) break;
    }
  }

  const files: { name: string; url: string }[] = [];
  for (let i = 0; i < paths.length; i += 500) {
    const chunk = paths.slice(i, i + 500);
    const { data } = await supabase.storage.from("photos").createSignedUrls(chunk, 60 * 60);
    for (const d of data ?? []) if (d.signedUrl && d.path) files.push({ name: zipName(d.path), url: d.signedUrl });
  }

  const csvs = await Promise.all(
    (Object.keys(EXPORTS) as (keyof typeof EXPORTS)[]).map(async (k) => ({
      name: EXPORTS[k].filename,
      content: await buildCsv(supabase, cemetery.id, k),
    })),
  );

  return NextResponse.json({ zipName: `${slugify(cemetery.name)}-backup-${new Date().toISOString().slice(0, 10)}.zip`, csvs, files });
}
