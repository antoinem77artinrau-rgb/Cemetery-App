import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";
import { APP_NAME } from "@/lib/config";
import { logout } from "@/app/login/actions";
import { switchCemetery } from "./actions";

const NAV = [
  { href: "/app", label: "Home" },
  { href: "/app/ledger", label: "Ledger pages" },
  { href: "/app/records", label: "Records" },
  { href: "/app/map", label: "Plot map" },
  { href: "/app/inquiries", label: "Inquiries" },
  { href: "/app/settings", label: "Settings & export" },
];

export default async function StaffLayout({ children }: LayoutProps<"/app">) {
  const { cemetery, allCemeteries, user } = await requireCemetery();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-stone-500">{APP_NAME}</div>
            {allCemeteries.length > 1 ? (
              <form action={switchCemetery} className="flex items-center gap-2">
                <select name="cemetery_id" defaultValue={cemetery.id} className="rounded border border-stone-300 bg-white px-2 py-1 font-serif text-lg font-semibold">
                  {allCemeteries.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button className="btn-secondary px-2 py-1 text-xs">Switch</button>
              </form>
            ) : (
              <div className="font-serif text-lg font-semibold">{cemetery.name}</div>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-stone-600">
            <span className="hidden sm:inline">{user.email}</span>
            <form action={logout}>
              <button className="underline">Log out</button>
            </form>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2 text-sm">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-1.5 text-stone-700 hover:bg-stone-100">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
