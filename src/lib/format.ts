import type { PlotStatus } from "./types";

export const STATUS_LABEL: Record<PlotStatus, string> = {
  available: "Available",
  sold: "Sold",
  occupied: "Occupied",
  reserved: "Reserved",
};

/** Tailwind classes for each plot status, used on the map and in badges. */
export const STATUS_STYLE: Record<PlotStatus, string> = {
  available: "bg-emerald-100 text-emerald-900 border-emerald-400",
  sold: "bg-sky-100 text-sky-900 border-sky-400",
  occupied: "bg-stone-300 text-stone-900 border-stone-500",
  reserved: "bg-amber-100 text-amber-900 border-amber-400",
};

export function plotLabel(p: {
  section: string | null;
  row_label: string | null;
  plot_number: string | null;
}) {
  const parts = [
    p.section ? `Section ${p.section}` : null,
    p.row_label ? `Row ${p.row_label}` : null,
    p.plot_number ? `Plot ${p.plot_number}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "Location not recorded";
}

export function lifeDates(r: { birth_date: string | null; death_date: string | null }) {
  if (!r.birth_date && !r.death_date) return "";
  return `${r.birth_date || "?"} – ${r.death_date || "?"}`;
}

/** Natural sort so "Row 2" comes before "Row 10". */
export function naturalCompare(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function clean(v: FormDataEntryValue | null): string | null {
  if (v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}
