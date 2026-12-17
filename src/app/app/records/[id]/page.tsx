import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCemetery } from "@/lib/cemetery";
import { signedUrls } from "@/lib/storage";
import type { BurialRecord } from "@/lib/types";
import { PhotoViewer } from "@/components/PhotoViewer";
import { RecordEditor } from "@/components/RecordEditor";

export const metadata = { title: "Record" };

export default async function RecordPage({ params }: PageProps<"/app/records/[id]">) {
  const { id } = await params;
  const { supabase } = await requireCemetery();
  const { data: record } = await supabase
    .from("burial_records")
    .select("*, ledger_page:ledger_pages(id, image_path, label, original_filename)")
    .eq("id", id)
    .maybeSingle();
  if (!record) notFound();
  const page = record.ledger_page as { id: string; image_path: string; label: string | null; original_filename: string | null } | null;
  const urls = page ? await signedUrls(supabase, [page.image_path]) : {};

  return (
    <div className="space-y-4">
      <Link href="/app/records" className="text-sm underline">← All records</Link>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <RecordEditor record={record as BurialRecord} />
          {record.plot_id && (
            <Link href={`/app/map?plot=${record.plot_id}`} className="btn-secondary">Show on plot map</Link>
          )}
        </div>
        <div>
          {page ? (
            <>
              <p className="mb-2 text-sm text-stone-600">
                Original ledger photo:{" "}
                <Link className="underline" href={`/app/ledger/${page.id}`}>{page.label || page.original_filename || "ledger page"}</Link>
              </p>
              <PhotoViewer src={urls[page.image_path]} alt="Original ledger page" />
            </>
          ) : (
            <p className="card text-sm text-stone-600">This record was typed in by hand, so it has no ledger photo.</p>
          )}
        </div>
      </div>
    </div>
  );
}
