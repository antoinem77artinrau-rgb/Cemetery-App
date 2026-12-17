import { requireCemetery } from "@/lib/cemetery";
import { signedUrls } from "@/lib/storage";
import type { BurialRecord, Plot, PlotPhoto } from "@/lib/types";
import { addPlotBlock } from "../actions";
import { StaffMap } from "./StaffMap";

export const metadata = { title: "Plot map" };

export default async function MapPage({ searchParams }: PageProps<"/app/map">) {
  const sp = await searchParams;
  const { supabase, cemetery } = await requireCemetery();
  const [{ data: plots }, { data: records }, { data: photos }] = await Promise.all([
    supabase.from("plots").select("*").eq("cemetery_id", cemetery.id).limit(10000),
    supabase
      .from("burial_records")
      .select("id, plot_id, full_name, birth_date, death_date, burial_date")
      .eq("cemetery_id", cemetery.id)
      .eq("status", "approved")
      .not("plot_id", "is", null)
      .limit(20000),
    supabase.from("plot_photos").select("*").eq("cemetery_id", cemetery.id).order("created_at", { ascending: false }),
  ]);
  const urls = await signedUrls(supabase, (photos ?? []).map((p) => p.image_path));

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold">Plot map</h1>
      <StaffMap
        cemeteryId={cemetery.id}
        plots={(plots ?? []) as Plot[]}
        records={(records ?? []) as Pick<BurialRecord, "id" | "plot_id" | "full_name" | "birth_date" | "death_date" | "burial_date">[]}
        photos={((photos ?? []) as PlotPhoto[]).map((p) => ({ ...p, url: urls[p.image_path] }))}
        initialPlotId={(sp.plot as string) ?? null}
      />
      <details className="card">
        <summary className="cursor-pointer font-semibold">Add a block of plots</summary>
        <p className="mt-2 text-sm text-stone-600">
          Lay out empty plots quickly, for example Section D with 6 rows of 12 plots. Plots that already exist are left alone.
        </p>
        <form action={addPlotBlock} className="mt-3 grid grid-cols-3 gap-2 sm:max-w-md">
          <div><label className="label">Section</label><input name="section" required className="input" placeholder="D" /></div>
          <div><label className="label">Rows</label><input name="rows" type="number" min={1} max={100} required className="input" defaultValue={5} /></div>
          <div><label className="label">Plots per row</label><input name="per_row" type="number" min={1} max={200} required className="input" defaultValue={10} /></div>
          <button className="btn col-span-3 sm:col-span-1">Add plots</button>
        </form>
      </details>
    </div>
  );
}
