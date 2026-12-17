import { NextResponse } from "next/server";
import { requireCemetery } from "@/lib/cemetery";
import { aiIsConfigured, readLedgerPage } from "@/lib/ai";

// Reading a page with AI can take a minute; allow up to 5 minutes.
export const maxDuration = 300;

/**
 * Sends one ledger photo to Claude and saves the draft records it finds.
 * Re-running it replaces the page's earlier *drafts* but never touches
 * records a person has already approved.
 */
export async function POST(_req: Request, ctx: RouteContext<"/api/ledger/[id]/read">) {
  const { id } = await ctx.params;
  const { supabase, cemetery } = await requireCemetery();

  const { data: page } = await supabase.from("ledger_pages").select("*").eq("id", id).single();
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });

  if (!aiIsConfigured()) {
    await supabase
      .from("ledger_pages")
      .update({
        status: "needs_review",
        ai_error: null,
        ai_page_notes: "AI reading is switched off (no Claude API key set). Add the records by hand below.",
      })
      .eq("id", id);
    return NextResponse.json({ ok: true, records: 0, ai: false });
  }

  await supabase.from("ledger_pages").update({ status: "reading", ai_error: null }).eq("id", id);

  try {
    const { data: file, error } = await supabase.storage.from("photos").download(page.image_path);
    if (error || !file) throw new Error("Could not open the photo.");
    const type = file.type === "image/png" || file.type === "image/webp" ? file.type : "image/jpeg";
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

    const { result, model } = await readLedgerPage({ base64, mediaType: type });

    await supabase.from("burial_records").delete().eq("ledger_page_id", id).eq("status", "draft");
    if (result.records.length) {
      const { error: insertError } = await supabase.from("burial_records").insert(
        result.records.map((r) => ({
          cemetery_id: cemetery.id,
          ledger_page_id: id,
          full_name: r.full_name,
          birth_date: r.birth_date,
          death_date: r.death_date,
          burial_date: r.burial_date,
          section: r.section,
          row_label: r.row,
          plot_number: r.plot_number,
          plot_owner: r.plot_owner,
          notes: r.notes,
          ai_confidence: r.confidence,
          status: "draft",
        })),
      );
      if (insertError) throw new Error(insertError.message);
    }
    await supabase
      .from("ledger_pages")
      .update({ status: "needs_review", ai_model: model, ai_page_notes: result.page_notes })
      .eq("id", id);
    return NextResponse.json({ ok: true, records: result.records.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Something went wrong reading this page.";
    console.error("Ledger reading failed", id, e);
    await supabase.from("ledger_pages").update({ status: "failed", ai_error: message }).eq("id", id);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
