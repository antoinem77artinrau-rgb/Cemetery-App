import type { SupabaseClient } from "@supabase/supabase-js";
import { toCsv } from "./csv";

export const EXPORTS = {
  records: {
    filename: "burial-records.csv",
    columns: [
      "id", "status", "full_name", "birth_date", "death_date", "burial_date", "section", "row_label",
      "plot_number", "plot_owner", "notes", "ai_confidence", "ledger_photo", "plot_id", "approved_at",
      "created_at", "updated_at",
    ],
  },
  plots: {
    filename: "plots.csv",
    columns: [
      "id", "section", "row_label", "plot_number", "status", "owner_name", "price", "notes",
      "latitude", "longitude", "gps_accuracy_m", "created_at", "updated_at",
    ],
  },
  photos: {
    filename: "photos.csv",
    columns: ["id", "kind", "file", "plot_id", "section", "row_label", "plot_number", "label", "latitude", "longitude", "created_at"],
  },
  inquiries: {
    filename: "inquiries.csv",
    columns: ["id", "created_at", "status", "name", "email", "phone", "message", "plot_id"],
  },
} as const;

export type ExportKind = keyof typeof EXPORTS;

/** The file name each photo gets inside the zip, so CSVs can point to it. */
export function zipName(imagePath: string) {
  const parts = imagePath.split("/");
  return `photos/${parts.slice(1).join("/")}`;
}

/** Fetches everything in pages of 1,000 so large cemeteries export fully. */
async function all<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function buildCsv(supabase: SupabaseClient, cemeteryId: string, kind: ExportKind) {
  const spec = EXPORTS[kind];
  let rows: Record<string, unknown>[] = [];
  if (kind === "records") {
    const data = await all<Record<string, unknown> & { ledger_page: { image_path: string } | null }>((a, b) =>
      supabase.from("burial_records").select("*, ledger_page:ledger_pages(image_path)").eq("cemetery_id", cemeteryId).order("created_at").range(a, b),
    );
    rows = data.map((r) => ({ ...r, ledger_photo: r.ledger_page ? zipName(r.ledger_page.image_path) : "" }));
  } else if (kind === "plots") {
    const data = await all<Record<string, unknown> & { price_cents: number | null }>((a, b) =>
      supabase.from("plots").select("*").eq("cemetery_id", cemeteryId).order("section").order("row_label").order("plot_number").range(a, b),
    );
    rows = data.map((p) => ({ ...p, price: p.price_cents != null ? (p.price_cents / 100).toFixed(2) : "" }));
  } else if (kind === "photos") {
    const [ledger, plotPhotos] = await Promise.all([
      all<Record<string, string>>((a, b) =>
        supabase.from("ledger_pages").select("id, image_path, label, original_filename, created_at").eq("cemetery_id", cemeteryId).range(a, b),
      ),
      all<Record<string, unknown> & { image_path: string; plot: Record<string, string> | null }>((a, b) =>
        supabase.from("plot_photos").select("*, plot:plots(section, row_label, plot_number)").eq("cemetery_id", cemeteryId).range(a, b),
      ),
    ]);
    rows = [
      ...ledger.map((l) => ({ id: l.id, kind: "ledger page", file: zipName(l.image_path), label: l.label || l.original_filename, created_at: l.created_at })),
      ...plotPhotos.map((p) => ({ ...p, kind: "headstone", file: zipName(p.image_path), ...(p.plot ?? {}), label: p.caption })),
    ];
  } else {
    rows = await all<Record<string, unknown>>((a, b) =>
      supabase.from("inquiries").select("*").eq("cemetery_id", cemeteryId).order("created_at").range(a, b),
    );
  }
  return toCsv(rows, [...spec.columns]);
}
