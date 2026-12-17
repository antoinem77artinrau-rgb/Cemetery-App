import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Cemetery } from "./types";

export const CEMETERY_COOKIE = "cemetery_id";

/**
 * Looks up the logged-in staff member and the cemetery they are working in.
 * A person can belong to more than one cemetery; the chosen one is kept in a
 * cookie. Sends them to login (or to set up a cemetery) when needed.
 */
export async function requireCemetery() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("memberships")
    .select("role, cemetery:cemeteries(*)")
    .eq("user_id", user.id)
    .order("created_at");

  const list = (memberships ?? []).filter((m) => m.cemetery) as unknown as {
    role: "admin" | "staff";
    cemetery: Cemetery;
  }[];
  if (list.length === 0) redirect("/signup?step=cemetery");

  const chosen = (await cookies()).get(CEMETERY_COOKIE)?.value;
  const current = list.find((m) => m.cemetery.id === chosen) ?? list[0];

  return {
    supabase,
    user,
    cemetery: current.cemetery,
    role: current.role,
    allCemeteries: list.map((m) => m.cemetery),
  };
}
