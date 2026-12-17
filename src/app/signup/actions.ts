"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/format";

function back(error: string, step?: string) {
  const q = new URLSearchParams({ error });
  if (step) q.set("step", step);
  redirect(`/signup?${q}`);
}

async function createCemeteryFor(name: string, town: string | null) {
  const supabase = await createClient();
  const base = slugify(name) || "cemetery";
  // Try a few web addresses in case the first is taken by another cemetery.
  for (let i = 0; i < 5; i++) {
    const slug = i === 0 ? base : `${base}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const { error } = await supabase.rpc("create_cemetery", { p_name: name, p_slug: slug, p_town: town });
    if (!error) return;
    if (!error.message.includes("duplicate")) back(error.message, "cemetery");
  }
  back("Could not pick a web address for this cemetery. Try a slightly different name.", "cemetery");
}

/** Step 1: create the staff login (and the cemetery, if we're logged in right away). */
export async function signup(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const cemeteryName = String(formData.get("cemetery_name") || "").trim();
  const town = String(formData.get("town") || "").trim() || null;

  if (!cemeteryName) back("Please enter your cemetery's name.");
  if (password.length < 8) back("Please choose a password of at least 8 characters.");

  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { pending_cemetery_name: cemeteryName, pending_town: town },
      emailRedirectTo: `${origin}/auth/confirm?next=/app`,
    },
  });
  if (error) back(error.message);

  if (!data.session) {
    // Email confirmation is switched on: they finish set-up after clicking the link.
    redirect(
      "/login?message=" +
        encodeURIComponent("Check your email for a confirmation link, then log in to finish setting up."),
    );
  }

  await createCemeteryFor(cemeteryName, town);
  redirect("/app?welcome=1");
}

/** Step 2 (only needed after email confirmation): create the cemetery. */
export async function createCemetery(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const name = String(formData.get("cemetery_name") || "").trim();
  const town = String(formData.get("town") || "").trim() || null;
  if (!name) back("Please enter your cemetery's name.", "cemetery");
  await createCemeteryFor(name, town);
  redirect("/app?welcome=1");
}
