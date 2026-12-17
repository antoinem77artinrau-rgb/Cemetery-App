"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PlotGrid } from "@/components/PlotGrid";
import { createClient } from "@/lib/supabase/client";
import { newPhotoPath, shrinkImage } from "@/lib/image";
import { lifeDates, STATUS_LABEL, STATUS_STYLE } from "@/lib/format";
import type { BurialRecord, Plot, PlotPhoto, PlotStatus } from "@/lib/types";
import { addPlotPhoto, savePlotGps, updatePlot } from "../actions";

type Rec = Pick<BurialRecord, "id" | "plot_id" | "full_name" | "birth_date" | "death_date" | "burial_date">;

function getPosition(): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

export function StaffMap({
  cemeteryId,
  plots,
  records,
  photos,
  initialPlotId,
}: {
  cemeteryId: string;
  plots: Plot[];
  records: Rec[];
  photos: (PlotPhoto & { url?: string })[];
  initialPlotId: string | null;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(initialPlotId);
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const byPlot = useMemo(() => {
    const m: Record<string, Rec[]> = {};
    for (const r of records) if (r.plot_id) (m[r.plot_id] ??= []).push(r);
    return m;
  }, [records]);

  const titles = useMemo(() => {
    const t: Record<string, string> = {};
    for (const p of plots) {
      const names = byPlot[p.id]?.map((r) => r.full_name).join(", ");
      t[p.id] = `${p.section}-${p.row_label}-${p.plot_number}: ${STATUS_LABEL[p.status]}${names ? ` (${names})` : ""}`;
    }
    return t;
  }, [plots, byPlot]);

  const highlightIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return undefined;
    return new Set(records.filter((r) => r.full_name.toLowerCase().includes(q)).map((r) => r.plot_id!));
  }, [search, records]);

  const plot = plots.find((p) => p.id === selectedId) ?? null;
  const plotPhotos = photos.filter((p) => p.plot_id === selectedId);

  async function takePhoto(file: File, alsoSaveGps: boolean) {
    if (!plot) return;
    setBusy("Getting your location…");
    const pos = await getPosition();
    try {
      setBusy("Uploading photo…");
      const blob = await shrinkImage(file, 2000);
      const path = newPhotoPath(cemeteryId, "plots");
      const { error } = await createClient().storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw new Error(error.message);
      await addPlotPhoto({
        plotId: plot.id,
        path,
        caption: null,
        lat: pos?.coords.latitude ?? null,
        lng: pos?.coords.longitude ?? null,
      });
      if (alsoSaveGps && pos) {
        await savePlotGps(plot.id, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      }
      if (alsoSaveGps && !pos) alert("Photo saved, but your phone didn't share its location. Check location permissions.");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Upload failed");
    }
    setBusy(null);
    router.refresh();
  }

  async function saveGpsOnly() {
    if (!plot) return;
    setBusy("Getting your location…");
    const pos = await getPosition();
    if (!pos) alert("Couldn't get your location. Check that location access is allowed for this site.");
    else await savePlotGps(plot.id, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="space-y-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find a name on the map…"
          className="input"
        />
        <PlotGrid plots={plots} selectedId={selectedId} highlightIds={highlightIds} onSelect={setSelectedId} titles={titles} />
      </div>

      <aside className="lg:sticky lg:top-4 lg:self-start">
        {!plot ? (
          <div className="card text-sm text-stone-600">Tap a plot to see who is buried there, who owns it, photos and notes.</div>
        ) : (
          <div className="card space-y-4" key={plot.id}>
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-serif text-xl font-semibold">
                Section {plot.section}, Row {plot.row_label}, Plot {plot.plot_number}
              </h2>
              <button className="text-sm underline" onClick={() => setSelectedId(null)}>Close</button>
            </div>
            <span className={`badge ${STATUS_STYLE[plot.status]}`}>{STATUS_LABEL[plot.status]}</span>

            <div>
              <div className="label">Buried here</div>
              {byPlot[plot.id]?.length ? (
                <ul className="space-y-1 text-sm">
                  {byPlot[plot.id].map((r) => (
                    <li key={r.id}>
                      <Link className="font-medium underline" href={`/app/records/${r.id}`}>{r.full_name}</Link>{" "}
                      <span className="text-stone-600">{lifeDates(r)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-stone-500">No approved burial records for this plot.</p>
              )}
            </div>

            <form action={updatePlot} className="space-y-2" onSubmit={() => setTimeout(() => router.refresh(), 300)}>
              <input type="hidden" name="id" value={plot.id} />
              <div>
                <label className="label">Status</label>
                <select name="status" defaultValue={plot.status} className="input">
                  {(Object.keys(STATUS_LABEL) as PlotStatus[]).map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Owner</label>
                <input name="owner_name" defaultValue={plot.owner_name ?? ""} className="input" />
              </div>
              <div>
                <label className="label">Price (for available plots)</label>
                <input name="price" inputMode="decimal" defaultValue={plot.price_cents != null ? (plot.price_cents / 100).toFixed(2) : ""} className="input" placeholder="e.g. 850" />
              </div>
              <div>
                <label className="label">Notes</label>
                <textarea name="notes" defaultValue={plot.notes ?? ""} rows={3} className="input" />
              </div>
              <button className="btn">Save plot</button>
            </form>

            <div className="space-y-2">
              <div className="label">Headstone photos &amp; location</div>
              <p className="text-xs text-stone-600">
                {plot.latitude != null
                  ? <>GPS saved: <a className="underline" target="_blank" href={`https://www.google.com/maps?q=${plot.latitude},${plot.longitude}`}>{plot.latitude.toFixed(6)}, {plot.longitude!.toFixed(6)}</a></>
                  : "No GPS location saved yet."}
              </p>
              {busy ? (
                <p className="text-sm text-sky-800">{busy}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <label className="btn cursor-pointer">
                    📷 Photo + save GPS
                    <input type="file" accept="image/*" capture="environment" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) takePhoto(f, true); e.target.value = ""; }} />
                  </label>
                  <label className="btn-secondary cursor-pointer">
                    Add photo only
                    <input type="file" accept="image/*" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) takePhoto(f, false); e.target.value = ""; }} />
                  </label>
                  <button type="button" className="btn-secondary" onClick={saveGpsOnly}>📍 Save my location</button>
                </div>
              )}
              <p className="text-xs text-stone-500">Stand at the headstone when saving the location.</p>
              {plotPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {plotPhotos.map((ph) => (
                    <a key={ph.id} href={ph.url} target="_blank">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ph.url} alt="Headstone" className="aspect-square w-full rounded object-cover" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
