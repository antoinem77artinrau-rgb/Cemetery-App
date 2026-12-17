import Link from "next/link";
import { APP_NAME } from "@/lib/config";

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <Link href="/" className="text-sm font-semibold uppercase tracking-widest text-stone-500">
        {APP_NAME}
      </Link>
      <h1 className="mt-2 mb-6 font-serif text-3xl font-semibold">{title}</h1>
      <div className="card">{children}</div>
    </main>
  );
}

export function FormMessage({ error, message }: { error?: string; message?: string }) {
  if (error) return <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (message) return <p className="mb-4 rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>;
  return null;
}
