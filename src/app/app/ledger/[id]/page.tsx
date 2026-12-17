import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCemetery } from "@/lib/cemetery";
import { signedUrls } from "@/lib/storage";
import { aiIsConfigured } from "@/lib/ai";
import type { BurialRecord, LedgerPage } from "@/lib/types";
import { PhotoViewer } from "@/components/PhotoViewer";
import { NewRecordForm, RecordEditor } from "@/components/RecordEditor";
import { addRecord, updateLedgerLabel } from "../../actions";
import { ReadAgainButton } from "./ReadAgainButton";

export const metadata = { title: "Review ledger page" };

export default async function ReviewPage({ params }: PageProps<"/app/ledger/[id]">) {
  const { id } = await params;
  const { supabase } = await requireCemetery();
  const { data: page } = await supabase.from("ledger_pages").select("*").eq("id", id).maybeSingle<LedgerPage>();
  if (!page) notFound();

  const { data } = await supabase
    .from("burial_records")
    .select("*")
    .eq("ledger_page_id", id)
    .order("created_at")
    .order("id");
  const records = (data ?? []) as BurialRecord[];
  const urls = await signedUrls(supabase, [page.image_path]);
  const drafts = records.filter((r) => r.status === "draft").length;
  const approved = records.filter((r) => r.status === "approved").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/app/ledger" className="text-sm underline">← All ledger pages</Link>
          <form action={updateLedgerLabel} className="mt-1 flex gap-2">
            <input type="hidden" name="id" value={page.id} />
            <input
              name="label"
              defaultValue={page.label ?? page.original_filename ?? ""}
              placeholder="Name this page, e.g. Book 2, page 14"
              className="input font-serif text-lg font-semibold"
            />
            <button className="btn-secondary">Save</button>
          </form>
        </div>
        <div className="text-sm text-stone-600">
          <b>{approved}</b> approved · <b>{drafts}</b> still to check
        </div>
      </div>

      {page.status === "failed" && (
        <div className="card border-red-300 bg-red-50 text-sm text-red-800">
          The AI couldn&apos;t read this page: {page.ai_error}. You can try again or type the records in by hand.
        </div>
      )}
      {page.ai_page_notes && <div className="card bg-stone-50 text-sm"><b>AI notes:</b> {page.ai_page_notes}</div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="lg:sticky lg:top-4 lg:self-start">
          <PhotoViewer src={urls[page.image_path]} alt="Ledger page photo" />
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {aiIsConfigured() && (
              <ReadAgainButton pageId={page.id} label={records.length ? "Read again with AI" : "Read with AI"} />
            )}
          </div>
          {records.length === 0 && page.status !== "reading" && (
            <p className="text-sm text-stone-600">No records on this page yet.</p>
          )}
          {page.status === "reading" && <p className="text-sm text-sky-800">The AI is reading this page. Refresh in a minute.</p>}
          {records.map((r, i) => (
            <RecordEditor key={r.id} record={r} index={i} />
          ))}
          <NewRecordForm ledgerPageId={page.id} action={addRecord} />
        </div>
      </div>
    </div>
  );
}
