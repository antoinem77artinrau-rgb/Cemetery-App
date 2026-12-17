import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-stone-500">{APP_NAME}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-stone-900 sm:text-5xl">
          Your cemetery&apos;s records, safe and searchable.
        </h1>
        <p className="mt-4 text-lg text-stone-600">
          Photograph your old burial books and let AI draft the records. Your staff check and
          approve every entry, keep a map of every plot, and families can find their loved ones
          online.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className="btn">Set up your cemetery</Link>
        <Link href="/login" className="btn-secondary">Staff log in</Link>
        <Link href="/c/willow-creek" className="btn-secondary">See a sample public page</Link>
      </div>
      <ul className="grid gap-3 text-sm text-stone-700 sm:grid-cols-2">
        <li className="card">📖 <b>Ledger digitizing.</b> Upload page photos, review AI drafts side by side.</li>
        <li className="card">🗺️ <b>Plot map.</b> Every section, row and plot, color-coded by status.</li>
        <li className="card">🔎 <b>Public search.</b> Families search by name and ask about available plots.</li>
        <li className="card">📦 <b>Your data, always.</b> Download every record and photo at any time.</li>
      </ul>
    </main>
  );
}
