"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReadAgainButton({ pageId, label }: { pageId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className="btn-secondary"
        disabled={busy}
        onClick={async () => {
          if (label !== "Read with AI" && !confirm("Replace this page's unapproved drafts with a fresh AI reading? Approved records are kept.")) return;
          setBusy(true);
          setError(null);
          const res = await fetch(`/api/ledger/${pageId}/read`, { method: "POST" });
          if (!res.ok) setError((await res.json()).error ?? "Failed");
          setBusy(false);
          router.refresh();
        }}
      >
        {busy ? "AI is reading… (up to a minute)" : label}
      </button>
      {error && <span className="mt-1 text-sm text-red-700">{error}</span>}
    </span>
  );
}
