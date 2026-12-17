import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";
import { setInquiryStatus } from "../actions";

export const metadata = { title: "Inquiries" };

export default async function InquiriesPage() {
  const { supabase, cemetery } = await requireCemetery();
  const { data } = await supabase
    .from("inquiries")
    .select("*, plot:plots(id, section, row_label, plot_number, status)")
    .eq("cemetery_id", cemetery.id)
    .order("status")
    .order("created_at", { ascending: false });
  const inquiries = data ?? [];

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-2xl font-semibold">Plot inquiries</h1>
      <p className="text-sm text-stone-600">Messages sent from your public page by people asking about buying a plot.</p>
      {inquiries.length === 0 && <p className="text-stone-600">No inquiries yet.</p>}
      <ul className="space-y-3">
        {inquiries.map((q) => (
          <li key={q.id} className={`card space-y-1 text-sm ${q.status === "new" ? "border-amber-300" : "opacity-70"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-base">{q.name}</b>
              <span className="text-stone-500">{new Date(q.created_at).toLocaleString()}</span>
            </div>
            <div className="flex flex-wrap gap-x-4">
              {q.email && <a className="underline" href={`mailto:${q.email}`}>{q.email}</a>}
              {q.phone && <a className="underline" href={`tel:${q.phone}`}>{q.phone}</a>}
            </div>
            {q.plot && (
              <div>
                About:{" "}
                <Link className="underline" href={`/app/map?plot=${q.plot.id}`}>
                  Section {q.plot.section}, Row {q.plot.row_label}, Plot {q.plot.plot_number}
                </Link>{" "}
                ({q.plot.status})
              </div>
            )}
            {q.message && <p className="whitespace-pre-wrap text-stone-800">{q.message}</p>}
            <form action={setInquiryStatus}>
              <input type="hidden" name="id" value={q.id} />
              <input type="hidden" name="status" value={q.status === "new" ? "handled" : "new"} />
              <button className="btn-secondary mt-1 py-1">{q.status === "new" ? "Mark as handled" : "Mark as new"}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
