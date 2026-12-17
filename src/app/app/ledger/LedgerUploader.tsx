"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { newPhotoPath, shrinkImage } from "@/lib/image";
import { createLedgerPage } from "../actions";

type Item = { name: string; state: string; error?: boolean };

export function LedgerUploader({ cemeteryId }: { cemeteryId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const list = Array.from(files);
    setItems(list.map((f) => ({ name: f.name, state: "Waiting…" })));
    const set = (i: number, state: string, error = false) =>
      setItems((prev) => prev.map((it, j) => (j === i ? { ...it, state, error } : it)));

    const supabase = createClient();
    // One page at a time keeps phones and slow connections happy.
    for (let i = 0; i < list.length; i++) {
      try {
        set(i, "Preparing photo…");
        const blob = await shrinkImage(list[i]);
        const path = newPhotoPath(cemeteryId, "ledger");
        set(i, "Uploading…");
        const { error } = await supabase.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error(error.message);
        const pageId = await createLedgerPage({ path, filename: list[i].name });
        set(i, "AI is reading the page (this can take a minute)…");
        router.refresh();
        const res = await fetch(`/api/ledger/${pageId}/read`, { method: "POST" });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Reading failed");
        set(i, body.ai === false ? "Uploaded. Ready for you to type in records." : `Done: found ${body.records} records to review.`);
      } catch (e) {
        set(i, e instanceof Error ? e.message : "Upload failed", true);
      }
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <div className="card space-y-3">
      <div>
        <h2 className="font-semibold">Add ledger pages</h2>
        <p className="text-sm text-stone-600">
          Take a clear, flat photo of each page in good light, or pick several photos at once.
          The AI drafts the records; nothing is final until someone approves it.
        </p>
      </div>
      <label className={`btn w-full cursor-pointer sm:w-auto ${busy ? "pointer-events-none opacity-50" : ""}`}>
        📷 Choose or take photos
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            handle(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {items.length > 0 && (
        <ul className="space-y-1 text-sm">
          {items.map((it, i) => (
            <li key={i} className={it.error ? "text-red-700" : "text-stone-700"}>
              <span className="font-medium">{it.name}</span>: {it.state}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
