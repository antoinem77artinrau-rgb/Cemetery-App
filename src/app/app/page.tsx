import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";

export const metadata = { title: "Home" };

export default async function Dashboard({ searchParams }: PageProps<"/app">) {
  const { supabase, cemetery } = await requireCemetery();
  const sp = await searchParams;
  const count = async (table: string, filter?: [string, string]) => {
    let q = supabase.from(table).select("id", { count: "exact", head: true }).eq("cemetery_id", cemetery.id);
    if (filter) q = q.eq(filter[0], filter[1]);
    return (await q).count ?? 0;
  };
  const [approved, drafts, pagesToReview, plots, available, newInquiries] = await Promise.all([
    count("burial_records", ["status", "approved"]),
    count("burial_records", ["status", "draft"]),
    count("ledger_pages", ["status", "needs_review"]),
    count("plots"),
    count("plots", ["status", "available"]),
    count("inquiries", ["status", "new"]),
  ]);

  return (
    <div className="space-y-6">
      {sp.welcome && (
        <div className="card border-emerald-300 bg-emerald-50 text-sm">
          <b>Welcome!</b> Your cemetery is set up. A good first step is to lay out your sections on the{" "}
          <Link className="underline" href="/app/map">plot map</Link>, then{" "}
          <Link className="underline" href="/app/ledger">upload a ledger page</Link>.
        </div>
      )}
      <h1 className="font-serif text-2xl font-semibold">{cemetery.name}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat href="/app/records?status=approved" label="Approved records" value={approved} />
        <Stat href="/app/records?status=draft" label="Drafts to check" value={drafts} highlight={drafts > 0} />
        <Stat href="/app/ledger" label="Pages to review" value={pagesToReview} highlight={pagesToReview > 0} />
        <Stat href="/app/map" label="Plots on map" value={plots} />
        <Stat href="/app/map" label="Plots available" value={available} />
        <Stat href="/app/inquiries" label="New inquiries" value={newInquiries} highlight={newInquiries > 0} />
      </div>
      <div className="card text-sm">
        Your public page:{" "}
        <Link className="font-medium underline" href={`/c/${cemetery.slug}`} target="_blank">
          /c/{cemetery.slug}
        </Link>
        {!cemetery.public_page_enabled && <span className="ml-2 text-amber-700">(currently hidden)</span>}
      </div>
    </div>
  );
}

function Stat({ href, label, value, highlight }: { href: string; label: string; value: number; highlight?: boolean }) {
  return (
    <Link href={href} className={`card block hover:border-stone-400 ${highlight ? "border-amber-300 bg-amber-50" : ""}`}>
      <div className="text-3xl font-semibold">{value}</div>
      <div className="text-sm text-stone-600">{label}</div>
    </Link>
  );
}
