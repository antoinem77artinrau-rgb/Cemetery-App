"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CEMETERY_COOKIE, requireCemetery } from "@/lib/cemetery";
import { createServiceClient } from "@/lib/supabase/server";
import { clean } from "@/lib/format";
import type { PlotStatus } from "@/lib/types";

// All of these run on the server for the logged-in staff member. The database
// rules double-check that every row belongs to their cemetery.

export async function switchCemetery(formData: FormData) {
  const id = String(formData.get("cemetery_id") || "");
  (await cookies()).set(CEMETERY_COOKIE, id, { path: "/", httpOnly: true, sameSite: "lax" });
  redirect("/app");
}

function recordFields(formData: FormData) {
  return {
    full_name: clean(formData.get("full_name")) ?? "",
    birth_date: clean(formData.get("birth_date")),
    death_date: clean(formData.get("death_date")),
    burial_date: clean(formData.get("burial_date")),
    section: clean(formData.get("section")),
    row_label: clean(formData.get("row_label")),
    plot_number: clean(formData.get("plot_number")),
    plot_owner: clean(formData.get("plot_owner")),
    notes: clean(formData.get("notes")),
  };
}

function refresh(ledgerPageId?: string | null) {
  revalidatePath("/app", "layout");
  if (ledgerPageId) revalidatePath(`/app/ledger/${ledgerPageId}`);
}

/** Save edits to a record without changing whether it is approved. */
export async function saveRecord(formData: FormData) {
  const { supabase } = await requireCemetery();
  const id = String(formData.get("id"));
  const { data } = await supabase
    .from("burial_records")
    .update(recordFields(formData))
    .eq("id", id)
    .select("ledger_page_id, status")
    .single();
  // Edits to an approved record keep the plot link in step.
  if (data?.status === "approved") await linkPlot(id);
  refresh(data?.ledger_page_id);
}

/**
 * Approve a record: it becomes final, shows on the public page, and is linked
 * to its plot on the map (the plot is created if it doesn't exist yet).
 */
export async function approveRecord(formData: FormData) {
  const { supabase, user } = await requireCemetery();
  const id = String(formData.get("id"));
  const fields = recordFields(formData);
  if (!fields.full_name) return;
  const { data } = await supabase
    .from("burial_records")
    .update({ ...fields, status: "approved", approved_by: user.id, approved_at: new Date().toISOString() })
    .eq("id", id)
    .select("ledger_page_id")
    .single();
  await linkPlot(id);
  if (data?.ledger_page_id) await updatePageStatus(data.ledger_page_id);
  refresh(data?.ledger_page_id);
}

export async function unapproveRecord(formData: FormData) {
  const { supabase } = await requireCemetery();
  const id = String(formData.get("id"));
  const { data } = await supabase
    .from("burial_records")
    .update({ status: "draft", approved_by: null, approved_at: null })
    .eq("id", id)
    .select("ledger_page_id")
    .single();
  if (data?.ledger_page_id) await updatePageStatus(data.ledger_page_id);
  refresh(data?.ledger_page_id);
}

/** Mark an AI draft as not a real record (e.g. a heading the AI misread). */
export async function rejectRecord(formData: FormData) {
  const { supabase } = await requireCemetery();
  const id = String(formData.get("id"));
  const { data } = await supabase
    .from("burial_records")
    .update({ status: "rejected" })
    .eq("id", id)
    .select("ledger_page_id")
    .single();
  if (data?.ledger_page_id) await updatePageStatus(data.ledger_page_id);
  refresh(data?.ledger_page_id);
}

export async function addRecord(formData: FormData) {
  const { supabase, cemetery } = await requireCemetery();
  const ledgerPageId = clean(formData.get("ledger_page_id"));
  const { data } = await supabase
    .from("burial_records")
    .insert({ cemetery_id: cemetery.id, ledger_page_id: ledgerPageId, ...recordFields(formData) })
    .select("id")
    .single();
  if (ledgerPageId) {
    await supabase.from("ledger_pages").update({ status: "needs_review" }).eq("id", ledgerPageId);
    refresh(ledgerPageId);
  } else if (data) {
    redirect(`/app/records/${data.id}`);
  }
}

async function updatePageStatus(ledgerPageId: string) {
  const { supabase } = await requireCemetery();
  const { count } = await supabase
    .from("burial_records")
    .select("id", { count: "exact", head: true })
    .eq("ledger_page_id", ledgerPageId)
    .eq("status", "draft");
  await supabase
    .from("ledger_pages")
    .update({ status: (count ?? 0) === 0 ? "done" : "needs_review" })
    .eq("id", ledgerPageId)
    .in("status", ["needs_review", "done"]);
}

/** Connect an approved record to the matching plot, creating the plot if needed. */
async function linkPlot(recordId: string) {
  const { supabase, cemetery } = await requireCemetery();
  const { data: r } = await supabase.from("burial_records").select("*").eq("id", recordId).single();
  if (!r || !r.section || !r.row_label || !r.plot_number) return;

  let { data: plot } = await supabase
    .from("plots")
    .select("*")
    .eq("cemetery_id", cemetery.id)
    .eq("section", r.section)
    .eq("row_label", r.row_label)
    .eq("plot_number", r.plot_number)
    .maybeSingle();

  if (!plot) {
    const { data } = await supabase
      .from("plots")
      .insert({
        cemetery_id: cemetery.id,
        section: r.section,
        row_label: r.row_label,
        plot_number: r.plot_number,
        status: "occupied",
        owner_name: r.plot_owner,
      })
      .select("*")
      .single();
    plot = data;
  } else {
    await supabase
      .from("plots")
      .update({ status: "occupied", owner_name: plot.owner_name ?? r.plot_owner })
      .eq("id", plot.id);
  }
  if (plot) await supabase.from("burial_records").update({ plot_id: plot.id }).eq("id", recordId);
}

// ---------------------------------------------------------------- plots

export async function updatePlot(formData: FormData) {
  const { supabase } = await requireCemetery();
  const id = String(formData.get("id"));
  const price = clean(formData.get("price"));
  await supabase
    .from("plots")
    .update({
      status: String(formData.get("status")) as PlotStatus,
      owner_name: clean(formData.get("owner_name")),
      notes: clean(formData.get("notes")),
      price_cents: price ? Math.round(parseFloat(price.replace(/[^0-9.]/g, "")) * 100) || null : null,
    })
    .eq("id", id);
  revalidatePath("/app/map");
}

/** Quickly lay out a block of empty plots, e.g. Section C, rows 1–5, plots 1–12. */
export async function addPlotBlock(formData: FormData) {
  const { supabase, cemetery } = await requireCemetery();
  const section = clean(formData.get("section"));
  const rows = Math.min(Math.max(parseInt(String(formData.get("rows"))) || 0, 1), 100);
  const perRow = Math.min(Math.max(parseInt(String(formData.get("per_row"))) || 0, 1), 200);
  if (!section) return;
  const plots = [];
  for (let r = 1; r <= rows; r++) {
    for (let p = 1; p <= perRow; p++) {
      plots.push({ cemetery_id: cemetery.id, section, row_label: String(r), plot_number: String(p) });
    }
  }
  await supabase.from("plots").upsert(plots, {
    onConflict: "cemetery_id,section,row_label,plot_number",
    ignoreDuplicates: true,
  });
  revalidatePath("/app/map");
}

export async function savePlotGps(plotId: string, lat: number, lng: number, accuracy: number | null) {
  const { supabase } = await requireCemetery();
  await supabase
    .from("plots")
    .update({ latitude: lat, longitude: lng, gps_accuracy_m: accuracy })
    .eq("id", plotId);
  revalidatePath("/app/map");
}

/** Called after the browser has uploaded a headstone photo to storage. */
export async function addPlotPhoto(input: {
  plotId: string;
  path: string;
  caption: string | null;
  lat: number | null;
  lng: number | null;
}) {
  const { supabase, cemetery, user } = await requireCemetery();
  if (!input.path.startsWith(`${cemetery.id}/`)) throw new Error("Wrong folder");
  await supabase.from("plot_photos").insert({
    cemetery_id: cemetery.id,
    plot_id: input.plotId,
    image_path: input.path,
    caption: input.caption,
    latitude: input.lat,
    longitude: input.lng,
    uploaded_by: user.id,
  });
  revalidatePath("/app/map");
}

// ---------------------------------------------------------------- ledger pages

/** Called after the browser has uploaded a ledger photo to storage. */
export async function createLedgerPage(input: { path: string; filename: string }) {
  const { supabase, cemetery, user } = await requireCemetery();
  if (!input.path.startsWith(`${cemetery.id}/`)) throw new Error("Wrong folder");
  const { data, error } = await supabase
    .from("ledger_pages")
    .insert({
      cemetery_id: cemetery.id,
      image_path: input.path,
      original_filename: input.filename,
      uploaded_by: user.id,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/app/ledger");
  return data.id as string;
}

export async function updateLedgerLabel(formData: FormData) {
  const { supabase } = await requireCemetery();
  const id = String(formData.get("id"));
  await supabase.from("ledger_pages").update({ label: clean(formData.get("label")) }).eq("id", id);
  refresh(id);
}

// ---------------------------------------------------------------- inquiries

export async function setInquiryStatus(formData: FormData) {
  const { supabase } = await requireCemetery();
  await supabase
    .from("inquiries")
    .update({ status: String(formData.get("status")) === "handled" ? "handled" : "new" })
    .eq("id", String(formData.get("id")));
  revalidatePath("/app/inquiries");
}

// ---------------------------------------------------------------- settings & team

export async function updateCemetery(formData: FormData) {
  const { supabase, cemetery, role } = await requireCemetery();
  if (role !== "admin") return;
  await supabase
    .from("cemeteries")
    .update({
      name: clean(formData.get("name")) ?? cemetery.name,
      town: clean(formData.get("town")),
      description: clean(formData.get("description")),
      contact_email: clean(formData.get("contact_email")),
      contact_phone: clean(formData.get("contact_phone")),
      public_page_enabled: formData.get("public_page_enabled") === "on",
    })
    .eq("id", cemetery.id);
  revalidatePath("/app", "layout");
}

/**
 * Admins add a staff member by email with a temporary password. If the
 * person already has a login (e.g. works at two cemeteries) they are just
 * added to this cemetery.
 */
export async function addStaff(formData: FormData) {
  const { cemetery, role } = await requireCemetery();
  const back = (msg: string, ok = false) =>
    redirect(`/app/settings?${ok ? "message" : "error"}=${encodeURIComponent(msg)}#team`);
  if (role !== "admin") back("Only admins can add staff.");

  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const newRole = formData.get("role") === "admin" ? "admin" : "staff";
  if (!email) back("Please enter an email.");
  if (password.length < 8) back("Temporary password must be at least 8 characters.");

  const admin = createServiceClient();
  let userId: string | undefined;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data.user) {
    userId = created.data.user.id;
  } else {
    // Already has a login: look them up instead.
    const { data } = await admin.rpc("find_user_id_by_email", { p_email: email });
    userId = data ?? undefined;
    if (!userId) back(created.error?.message ?? "Could not add that person.");
  }

  const { error } = await admin
    .from("memberships")
    .upsert({ cemetery_id: cemetery.id, user_id: userId!, role: newRole });
  if (error) back(error.message);
  back(`${email} can now log in to ${cemetery.name}.`, true);
}

export async function removeStaff(formData: FormData) {
  const { cemetery, role, user } = await requireCemetery();
  if (role !== "admin") return;
  const userId = String(formData.get("user_id"));
  if (userId === user.id) return; // don't lock yourself out
  await createServiceClient().from("memberships").delete().eq("cemetery_id", cemetery.id).eq("user_id", userId);
  revalidatePath("/app/settings");
}
