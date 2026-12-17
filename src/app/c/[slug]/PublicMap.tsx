"use client";

import { useRouter } from "next/navigation";
import { PlotGrid, type GridPlot } from "@/components/PlotGrid";

export function PublicMap({ plots, selectedId, highlightIds, slug, q }: {
  plots: GridPlot[];
  selectedId: string | null;
  highlightIds: string[];
  slug: string;
  q: string;
}) {
  const router = useRouter();
  return (
    <PlotGrid
      plots={plots}
      selectedId={selectedId}
      highlightIds={new Set(highlightIds)}
      onSelect={(id) => {
        const params = new URLSearchParams({ plot: id });
        if (q) params.set("q", q);
        router.push(`/c/${slug}?${params}#plot`, { scroll: false });
        setTimeout(() => document.getElementById("plot")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 300);
      }}
    />
  );
}
