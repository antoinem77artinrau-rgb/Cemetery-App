"use client";

import { naturalCompare, STATUS_LABEL, STATUS_STYLE } from "@/lib/format";
import type { PlotStatus } from "@/lib/types";

export type GridPlot = {
  id: string;
  section: string;
  row_label: string;
  plot_number: string;
  status: PlotStatus;
};

/**
 * Draws the cemetery as a grid: one block per section, one line per row, one
 * square per plot, colored by status. Used by staff and on the public page.
 */
export function PlotGrid({
  plots,
  selectedId,
  highlightIds,
  onSelect,
  titles,
}: {
  plots: GridPlot[];
  selectedId?: string | null;
  highlightIds?: Set<string>;
  onSelect?: (id: string) => void;
  titles?: Record<string, string>;
}) {
  const sections = new Map<string, Map<string, GridPlot[]>>();
  for (const p of plots) {
    if (!sections.has(p.section)) sections.set(p.section, new Map());
    const rows = sections.get(p.section)!;
    if (!rows.has(p.row_label)) rows.set(p.row_label, []);
    rows.get(p.row_label)!.push(p);
  }
  const sectionNames = [...sections.keys()].sort(naturalCompare);

  return (
    <div className="space-y-4">
      <Legend />
      {sectionNames.length === 0 && <p className="text-sm text-stone-600">No plots on the map yet.</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {sectionNames.map((s) => {
          const rows = sections.get(s)!;
          const rowNames = [...rows.keys()].sort(naturalCompare);
          return (
            <section key={s} className="card overflow-x-auto">
              <h3 className="mb-2 font-serif text-lg font-semibold">Section {s}</h3>
              <div className="space-y-1">
                {rowNames.map((r) => (
                  <div key={r} className="flex items-center gap-1">
                    <span className="w-12 flex-none text-right text-xs text-stone-500">Row {r}</span>
                    {rows
                      .get(r)!
                      .sort((a, b) => naturalCompare(a.plot_number, b.plot_number))
                      .map((p) => {
                        const selected = p.id === selectedId;
                        const highlighted = highlightIds?.has(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            title={titles?.[p.id] ?? `Section ${s}, Row ${r}, Plot ${p.plot_number}: ${STATUS_LABEL[p.status]}`}
                            onClick={() => onSelect?.(p.id)}
                            className={`h-9 min-w-9 flex-none rounded border text-xs font-medium ${STATUS_STYLE[p.status]} ${
                              selected ? "ring-4 ring-stone-900 ring-offset-1" : highlighted ? "ring-2 ring-fuchsia-600" : ""
                            } ${onSelect ? "cursor-pointer hover:brightness-95" : "cursor-default"}`}
                          >
                            {p.plot_number}
                          </button>
                        );
                      })}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {(Object.keys(STATUS_LABEL) as PlotStatus[]).map((s) => (
        <span key={s} className={`badge ${STATUS_STYLE[s]}`}>{STATUS_LABEL[s]}</span>
      ))}
    </div>
  );
}
