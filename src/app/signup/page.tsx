import Link from "next/link";
import { AuthShell, FormMessage } from "@/components/AuthShell";
import { createClient } from "@/lib/supabase/server";
import { createCemetery, signup } from "./actions";

export const metadata = { title: "Set up your cemetery" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const meta = user.user_metadata ?? {};
    return (
      <AuthShell title="Name your cemetery">
        <FormMessage error={sp.error as string} />
        <p className="mb-4 text-sm text-stone-600">
          You&apos;re logged in as {user.email}. One last step: tell us about your cemetery.
        </p>
        <form action={createCemetery} className="space-y-4">
          <CemeteryFields defaultName={meta.pending_cemetery_name} defaultTown={meta.pending_town} />
          <button className="btn w-full">Create cemetery</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Set up your cemetery">
      <FormMessage error={sp.error as string} />
      <form action={signup} className="space-y-4">
        <CemeteryFields />
        <hr className="border-stone-200" />
        <div>
          <label className="label" htmlFor="email">Your email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Choose a password</label>
          <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
        </div>
        <button className="btn w-full">Create account</button>
      </form>
      <p className="mt-4 text-sm text-stone-600">
        Already have an account? <Link className="underline" href="/login">Log in</Link>
      </p>
    </AuthShell>
  );
}

function CemeteryFields({ defaultName, defaultTown }: { defaultName?: string; defaultTown?: string }) {
  return (
    <>
      <div>
        <label className="label" htmlFor="cemetery_name">Cemetery name</label>
        <input className="input" id="cemetery_name" name="cemetery_name" defaultValue={defaultName} placeholder="e.g. St. Mary's Churchyard" required />
      </div>
      <div>
        <label className="label" htmlFor="town">Town / county (optional)</label>
        <input className="input" id="town" name="town" defaultValue={defaultTown} />
      </div>
    </>
  );
}
