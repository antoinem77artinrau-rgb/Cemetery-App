import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";
import { lifeDates, plotLabel } from "@/lib/format";
import type { BurialRecord } from "@/lib/types";

export const metadata = { title: "Records" };

const TABS = [
  ["approved", "Approved"],
  ["draft", "Drafts to check"],
  ["rejected", "Not records"],
  ["all", "All"],
] as const;

export default async function RecordsPage({ searchParams }: PageProps<"/app/records">) {
  const sp = await searchParams;
  const status = (sp.status as string) || "approved";
  const q = ((sp.q as string) || "").trim();
  const { supabase, cemetery } = await requireCemetery();

  let query = supabase
    .from("burial_records")
    .select("*")
    .eq("cemetery_id", cemetery.id)
    .order("full_name")
    .limit(500);
  if (status !== "all") query = query.eq("status", status);
  if (q) query = query.ilike("full_name", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await query;
  const records = (data ?? []) as BurialRecord[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-2xl font-semibold">Burial records</h1>
        <Link href="/app/records/new" className="btn-secondary">+ Add a record</Link>
      </div>
      <form className="flex gap-2">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Search by name" className="input" />
        <button className="btn">Search</button>
      </form>
      <div className="flex flex-wrap gap-1 text-sm">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/app/records?status=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`rounded-md px-3 py-1 ${status === key ? "bg-stone-800 text-white" : "bg-white border border-stone-300"}`}
          >
            {label}
          </Link>
        ))}
      </div>
      {records.length === 0 ? (
        <p className="text-stone-600">No records found.</p>
      ) : (
        <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {records.map((r) => (
            <li key={r.id}>
              <Link href={`/app/records/${r.id}`} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3 hover:bg-stone-50">
                <span className="font-medium">{r.full_name || "(no name)"}</span>
                <span className="text-sm text-stone-600">{lifeDates(r)}</span>
                <span className="w-full text-sm text-stone-500 sm:w-auto">{plotLabel(r)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {records.length === 500 && <p className="text-sm text-stone-500">Showing the first 500. Search to narrow it down.</p>}
    </div>
  );
}
