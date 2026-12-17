import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";
import { signedUrls } from "@/lib/storage";
import type { LedgerPage } from "@/lib/types";
import { LedgerUploader } from "./LedgerUploader";

export const metadata = { title: "Ledger pages" };

const STATUS: Record<LedgerPage["status"], [string, string]> = {
  uploaded: ["Uploaded", "bg-stone-100 border-stone-300"],
  reading: ["AI reading…", "bg-sky-50 border-sky-300"],
  needs_review: ["Needs review", "bg-amber-50 border-amber-300"],
  done: ["All checked", "bg-emerald-50 border-emerald-300"],
  failed: ["Reading failed", "bg-red-50 border-red-300"],
};

export default async function LedgerList() {
  const { supabase, cemetery } = await requireCemetery();
  const { data } = await supabase
    .from("ledger_pages")
    .select("*, burial_records(status)")
    .eq("cemetery_id", cemetery.id)
    .order("created_at", { ascending: false });
  const pages = (data ?? []) as (LedgerPage & { burial_records: { status: string }[] })[];
  const urls = await signedUrls(supabase, pages.map((p) => p.image_path));

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold">Ledger pages</h1>
      <LedgerUploader cemeteryId={cemetery.id} />
      {pages.length === 0 ? (
        <p className="text-stone-600">No pages yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pages.map((p) => {
            const drafts = p.burial_records.filter((r) => r.status === "draft").length;
            const approved = p.burial_records.filter((r) => r.status === "approved").length;
            const [label, style] = STATUS[p.status];
            return (
              <li key={p.id}>
                <Link href={`/app/ledger/${p.id}`} className="card flex gap-3 hover:border-stone-400">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urls[p.image_path]} alt="" className="h-24 w-20 flex-none rounded object-cover" />
                  <div className="min-w-0 text-sm">
                    <div className="truncate font-medium">{p.label || p.original_filename || "Ledger page"}</div>
                    <div className="text-stone-500">{new Date(p.created_at).toLocaleDateString()}</div>
                    <span className={`badge mt-1 ${style}`}>{label}</span>
                    <div className="mt-1 text-stone-600">
                      {approved} approved · {drafts} to check
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
