"use client";

import { useState } from "react";
import JSZip from "jszip";

/** Download buttons. The "everything" zip is built right in the browser. */
export function ExportPanel() {
  const [status, setStatus] = useState<string | null>(null);

  async function downloadAll() {
    try {
      setStatus("Gathering records…");
      const res = await fetch("/api/export/photos");
      if (!res.ok) throw new Error("Could not start the export.");
      const { zipName, csvs, files } = (await res.json()) as {
        zipName: string;
        csvs: { name: string; content: string }[];
        files: { name: string; url: string }[];
      };
      const zip = new JSZip();
      for (const c of csvs) zip.file(c.name, c.content);
      zip.file(
        "README.txt",
        "This is a full copy of your cemetery's data.\r\n\r\n" +
          "burial-records.csv  every burial record (the ledger_photo column names its photo in /photos)\r\n" +
          "plots.csv           every plot with status, owner and GPS\r\n" +
          "photos.csv          a list of every photo and what it belongs to\r\n" +
          "inquiries.csv       messages from the public page\r\n" +
          "photos/             the original ledger page and headstone photos\r\n",
      );
      let done = 0;
      // Download a few photos at a time.
      const queue = [...files];
      const failed: string[] = [];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length) {
            const f = queue.shift()!;
            try {
              const r = await fetch(f.url);
              if (!r.ok) throw new Error();
              zip.file(f.name, await r.blob());
            } catch {
              failed.push(f.name);
            }
            done++;
            setStatus(`Downloading photos… ${done} of ${files.length}`);
          }
        }),
      );
      if (failed.length) zip.file("MISSING-PHOTOS.txt", failed.join("\r\n"));
      setStatus("Packing the zip file…");
      const blob = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = zipName;
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus(failed.length ? `Done, but ${failed.length} photos could not be downloaded (listed in MISSING-PHOTOS.txt).` : "Done! Check your downloads.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Export failed.");
    }
  }

  return (
    <div className="space-y-3">
      <button onClick={downloadAll} className="btn" disabled={!!status && !status.startsWith("Done") && !status.includes("failed")}>
        ⬇ Download everything (records + photos, .zip)
      </button>
      {status && <p className="text-sm text-stone-700">{status}</p>}
      <div className="flex flex-wrap gap-2 text-sm">
        <a className="btn-secondary" href="/api/export/csv?kind=records">Burial records (.csv)</a>
        <a className="btn-secondary" href="/api/export/csv?kind=plots">Plots (.csv)</a>
        <a className="btn-secondary" href="/api/export/csv?kind=inquiries">Inquiries (.csv)</a>
      </div>
    </div>
  );
}
