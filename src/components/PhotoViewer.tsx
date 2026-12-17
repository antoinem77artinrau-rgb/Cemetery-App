"use client";

import { useState } from "react";

/** Shows a ledger photo with a zoom toggle so faint handwriting can be checked. */
export function PhotoViewer({ src, alt }: { src: string; alt: string }) {
  const [zoom, setZoom] = useState(1);
  return (
    <div className="card p-2">
      <div className="mb-2 flex items-center gap-2 text-sm">
        <span className="text-stone-600">Zoom</span>
        {[1, 1.5, 2.5].map((z) => (
          <button
            key={z}
            type="button"
            onClick={() => setZoom(z)}
            className={`rounded border px-2 py-0.5 ${zoom === z ? "border-stone-800 bg-stone-800 text-white" : "border-stone-300"}`}
          >
            {z === 1 ? "Fit" : `${z}×`}
          </button>
        ))}
        <a href={src} target="_blank" className="ml-auto underline">Open full size</a>
      </div>
      <div className="max-h-[75vh] overflow-auto rounded bg-stone-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} style={{ width: `${zoom * 100}%`, maxWidth: "none" }} className="block" />
      </div>
    </div>
  );
}
