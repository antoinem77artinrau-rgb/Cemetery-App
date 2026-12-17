"use server";

import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { clean } from "@/lib/format";

/** Saves a "I'd like to buy a plot" message from the public page. */
export async function submitInquiry(formData: FormData) {
  const slug = String(formData.get("slug") || "");
  const back = (q: string) => redirect(`/c/${encodeURIComponent(slug)}?${q}#inquiry`);

  // Hidden field that only spam bots fill in.
  if (clean(formData.get("website"))) back("sent=1");

  const name = clean(formData.get("name"));
  const email = clean(formData.get("email"));
  const phone = clean(formData.get("phone"));
  const message = clean(formData.get("message"))?.slice(0, 4000) ?? null;
  const plotId = clean(formData.get("plot_id"));
  if (!name || (!email && !phone)) back("inquiry_error=" + encodeURIComponent("Please give your name and an email or phone number."));

  const db = createServiceClient();
  const { data: cemetery } = await db.from("cemeteries").select("id").eq("slug", slug).eq("public_page_enabled", true).maybeSingle();
  if (!cemetery) back("inquiry_error=" + encodeURIComponent("This cemetery isn't accepting inquiries online."));

  let validPlot: string | null = null;
  if (plotId) {
    const { data: plot } = await db.from("plots").select("id").eq("id", plotId).eq("cemetery_id", cemetery!.id).maybeSingle();
    validPlot = plot?.id ?? null;
  }

  await db.from("inquiries").insert({
    cemetery_id: cemetery!.id,
    plot_id: validPlot,
    name: name!.slice(0, 200),
    email: email?.slice(0, 200) ?? null,
    phone: phone?.slice(0, 50) ?? null,
    message,
  });
  back("sent=1");
}
