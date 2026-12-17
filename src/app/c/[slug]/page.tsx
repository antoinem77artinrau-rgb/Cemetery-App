import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { lifeDates, plotLabel, STATUS_LABEL, STATUS_STYLE } from "@/lib/format";
import { PAYMENTS_ENABLED } from "@/lib/payments";
import { signedUrls } from "@/lib/storage";
import type { PlotStatus } from "@/lib/types";
import { PublicMap } from "./PublicMap";
import { submitInquiry } from "./actions";

// The public page reads with the server's master key, so it must pick only
// fields that are safe to show: approved records, plot status, no owners.

async function getCemetery(slug: string) {
  const db = createServiceClient();
  const { data } = await db
    .from("cemeteries")
    .select("id, name, slug, town, description, contact_email, contact_phone")
    .eq("slug", slug)
    .eq("public_page_enabled", true)
    .maybeSingle();
  return { db, cemetery: data };
}

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { cemetery } = await getCemetery((await params).slug);
  return { title: cemetery ? `${cemetery.name}: burial search` : "Not found" };
}

export default async function PublicCemeteryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const q = ((sp.q as string) || "").trim().slice(0, 100);
  const selectedPlotId = (sp.plot as string) || null;

  const { db, cemetery } = await getCemetery(slug);
  if (!cemetery) notFound();

  const plotsQ = db
    .from("plots")
    .select("id, section, row_label, plot_number, status, price_cents")
    .eq("cemetery_id", cemetery.id)
    .limit(10000);
  const resultsQ = q
    ? db
        .from("burial_records")
        .select("id, full_name, birth_date, death_date, burial_date, section, row_label, plot_number, plot_id")
        .eq("cemetery_id", cemetery.id)
        .eq("status", "approved")
        .ilike("full_name", `%${q.replace(/[%_]/g, "")}%`)
        .order("full_name")
        .limit(100)
    : null;
  const [{ data: plotsData }, resultsRes] = await Promise.all([plotsQ, resultsQ]);
  const plots = (plotsData ?? []) as { id: string; section: string; row_label: string; plot_number: string; status: PlotStatus; price_cents: number | null }[];
  const results = resultsRes?.data ?? [];

  const selected = plots.find((p) => p.id === selectedPlotId) ?? null;
  let selectedBurials: { id: string; full_name: string; birth_date: string | null; death_date: string | null; burial_date: string | null }[] = [];
  let selectedPhotos: string[] = [];
  if (selected) {
    const [{ data: b }, { data: ph }] = await Promise.all([
      db.from("burial_records").select("id, full_name, birth_date, death_date, burial_date").eq("plot_id", selected.id).eq("status", "approved"),
      db.from("plot_photos").select("image_path").eq("plot_id", selected.id).order("created_at", { ascending: false }).limit(6),
    ]);
    selectedBurials = b ?? [];
    const urls = await signedUrls(db, (ph ?? []).map((p) => p.image_path));
    selectedPhotos = Object.values(urls);
  }
  const availablePlots = plots.filter((p) => p.status === "available");

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8">
      <header>
        <h1 className="font-serif text-3xl font-semibold sm:text-4xl">{cemetery.name}</h1>
        {cemetery.town && <p className="text-stone-600">{cemetery.town}</p>}
        {cemetery.description && <p className="mt-3 max-w-2xl text-stone-700">{cemetery.description}</p>}
      </header>

      <section className="card space-y-4">
        <h2 className="font-serif text-xl font-semibold">Find a loved one</h2>
        <form className="flex gap-2" action={`/c/${slug}`}>
          <input name="q" defaultValue={q} placeholder="Search by name, e.g. Harper" className="input" aria-label="Name" />
          <button className="btn">Search</button>
        </form>
        {q && (
          results.length === 0 ? (
            <p className="text-sm text-stone-600">
              No one named “{q}” found. Try just a surname, or a different spelling. Older records are still being added.
            </p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {results.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-medium">{r.full_name}</div>
                    <div className="text-sm text-stone-600">
                      {lifeDates(r)}{r.burial_date ? ` · buried ${r.burial_date}` : ""}
                    </div>
                    <div className="text-sm text-stone-500">{plotLabel(r)}</div>
                  </div>
                  {r.plot_id && (
                    <Link href={`/c/${slug}?q=${encodeURIComponent(q)}&plot=${r.plot_id}#plot`} className="btn-secondary py-1" scroll={false}>
                      Show on map
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      <section id="map" className="space-y-3">
        <h2 className="font-serif text-xl font-semibold">Cemetery map</h2>
        <p className="text-sm text-stone-600">Tap a plot to see who rests there, or to ask about an available plot.</p>
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <PublicMap
            plots={plots}
            selectedId={selected?.id ?? null}
            highlightIds={results.map((r) => r.plot_id).filter(Boolean) as string[]}
            slug={slug}
            q={q}
          />
          <aside id="plot" className="lg:sticky lg:top-4 lg:self-start">
            {selected ? (
              <div className="card space-y-3">
                <h3 className="font-serif text-lg font-semibold">{plotLabel(selected)}</h3>
                <span className={`badge ${STATUS_STYLE[selected.status]}`}>{STATUS_LABEL[selected.status]}</span>
                {selectedBurials.length > 0 && (
                  <ul className="space-y-1">
                    {selectedBurials.map((b) => (
                      <li key={b.id}>
                        <div className="font-medium">{b.full_name}</div>
                        <div className="text-sm text-stone-600">{lifeDates(b)}</div>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedPhotos.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {selectedPhotos.map((u) => (
                      <a key={u} href={u} target="_blank">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt="Headstone" className="aspect-square w-full rounded object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {selected.status === "available" && (
                  <div className="space-y-2">
                    {selected.price_cents != null && (
                      <p className="text-sm">Price: <b>${(selected.price_cents / 100).toLocaleString(undefined, { minimumFractionDigits: 0 })}</b></p>
                    )}
                    <Link href={`/c/${slug}?plot=${selected.id}#inquiry`} className="btn w-full">Ask about this plot</Link>
                    {/* PAYMENTS: when Stripe is set up (src/lib/payments.ts), a "Buy online" button goes here. */}
                    {PAYMENTS_ENABLED && <button className="btn-approve w-full" disabled>Buy online</button>}
                  </div>
                )}
              </div>
            ) : (
              <div className="card text-sm text-stone-600">Select a plot on the map.</div>
            )}
          </aside>
        </div>
      </section>

      <section id="inquiry" className="card max-w-2xl space-y-3">
        <h2 className="font-serif text-xl font-semibold">Ask about buying a plot</h2>
        {sp.sent ? (
          <p className="rounded-md bg-emerald-50 p-3 text-emerald-900">
            Thank you. Your message has been sent and someone from {cemetery.name} will be in touch.
          </p>
        ) : (
          <form action={submitInquiry} className="space-y-3">
            {sp.inquiry_error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{sp.inquiry_error as string}</p>}
            <input type="hidden" name="slug" value={slug} />
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div>
              <label className="label">Plot you&apos;re interested in (optional)</label>
              <select name="plot_id" defaultValue={selected?.status === "available" ? selected.id : ""} className="input">
                <option value="">No particular plot / not sure</option>
                {availablePlots.map((p) => (
                  <option key={p.id} value={p.id}>{plotLabel(p)}</option>
                ))}
              </select>
            </div>
            <div><label className="label">Your name</label><input name="name" required className="input" autoComplete="name" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Email</label><input name="email" type="email" className="input" autoComplete="email" /></div>
              <div><label className="label">Phone</label><input name="phone" type="tel" className="input" autoComplete="tel" /></div>
            </div>
            <div><label className="label">Message</label><textarea name="message" rows={3} className="input" placeholder="e.g. We're looking for two plots side by side." /></div>
            <button className="btn">Send inquiry</button>
          </form>
        )}
        {(cemetery.contact_email || cemetery.contact_phone) && (
          <p className="text-sm text-stone-600">
            Or contact us directly:{" "}
            {cemetery.contact_email && <a className="underline" href={`mailto:${cemetery.contact_email}`}>{cemetery.contact_email}</a>}
            {cemetery.contact_email && cemetery.contact_phone && " · "}
            {cemetery.contact_phone && <a className="underline" href={`tel:${cemetery.contact_phone}`}>{cemetery.contact_phone}</a>}
          </p>
        )}
      </section>
    </main>
  );
}
