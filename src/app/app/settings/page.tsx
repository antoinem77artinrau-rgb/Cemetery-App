import Link from "next/link";
import { requireCemetery } from "@/lib/cemetery";
import { addStaff, removeStaff, updateCemetery } from "../actions";
import { ExportPanel } from "./ExportPanel";
import { FormMessage } from "@/components/AuthShell";

export const metadata = { title: "Settings & export" };

export default async function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  const sp = await searchParams;
  const { supabase, cemetery, role, user } = await requireCemetery();
  const isAdmin = role === "admin";
  const { data: team } = await supabase.rpc("team_members", { cid: cemetery.id });

  return (
    <div className="max-w-3xl space-y-8">
      <section className="space-y-3">
        <h1 className="font-serif text-2xl font-semibold">Download your data</h1>
        <p className="text-sm text-stone-600">
          Your records belong to you. Download a complete copy at any time, as spreadsheet files and the original photos.
        </p>
        <div className="card"><ExportPanel /></div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold">Cemetery details</h2>
        <form action={updateCemetery} className="card space-y-3">
          <fieldset disabled={!isAdmin} className="space-y-3">
            <div><label className="label">Name</label><input name="name" defaultValue={cemetery.name} className="input" required /></div>
            <div><label className="label">Town / county</label><input name="town" defaultValue={cemetery.town ?? ""} className="input" /></div>
            <div>
              <label className="label">About (shown on your public page)</label>
              <textarea name="description" defaultValue={cemetery.description ?? ""} rows={3} className="input" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Public contact email</label><input name="contact_email" type="email" defaultValue={cemetery.contact_email ?? ""} className="input" /></div>
              <div><label className="label">Public contact phone</label><input name="contact_phone" defaultValue={cemetery.contact_phone ?? ""} className="input" /></div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="public_page_enabled" defaultChecked={cemetery.public_page_enabled} />
              Show the public search page
            </label>
            <p className="text-sm text-stone-600">
              Public page address: <Link className="underline" href={`/c/${cemetery.slug}`} target="_blank">/c/{cemetery.slug}</Link>
            </p>
            {isAdmin ? <button className="btn">Save details</button> : <p className="text-sm text-stone-500">Only admins can change these.</p>}
          </fieldset>
        </form>
      </section>

      <section id="team" className="space-y-3">
        <h2 className="font-serif text-xl font-semibold">Team</h2>
        <FormMessage error={sp.error as string} message={sp.message as string} />
        <ul className="card divide-y divide-stone-100 p-0">
          {(team ?? []).map((m: { user_id: string; email: string; role: string }) => (
            <li key={m.user_id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
              <span>{m.email} <span className="text-stone-500">({m.role})</span></span>
              {isAdmin && m.user_id !== user.id && (
                <form action={removeStaff}>
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <button className="text-red-700 underline">Remove</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {isAdmin && (
          <form action={addStaff} className="card space-y-3">
            <h3 className="font-semibold">Add a staff member</h3>
            <p className="text-sm text-stone-600">
              Give them this email and temporary password. If they already have a login elsewhere, their existing password stays.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
              <div><label className="label">Temporary password</label><input name="password" minLength={8} required className="input" /></div>
              <div>
                <label className="label">Role</label>
                <select name="role" className="input"><option value="staff">Staff</option><option value="admin">Admin</option></select>
              </div>
            </div>
            <button className="btn">Add staff member</button>
          </form>
        )}
      </section>
    </div>
  );
}
