import Link from "next/link";
import { AuthShell, FormMessage } from "@/components/AuthShell";
import { login } from "./actions";

export const metadata = { title: "Staff log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  return (
    <AuthShell title="Staff log in">
      <FormMessage error={sp.error as string} message={sp.message as string} />
      <form action={login} className="space-y-4">
        <input type="hidden" name="next" value={(sp.next as string) || "/app"} />
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button className="btn w-full">Log in</button>
      </form>
      <p className="mt-4 text-sm text-stone-600">
        New cemetery? <Link className="underline" href="/signup">Set up an account</Link>
      </p>
    </AuthShell>
  );
}
