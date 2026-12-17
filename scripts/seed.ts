/**
 * Fills the database with a made-up cemetery for demos: "Willow Creek
 * Cemetery". Safe to run again: it deletes and rebuilds only that cemetery.
 *
 *   npm run seed
 *
 * Demo login: demo@example.com / willowcreek-demo
 * Everyone in this file is fictional.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment variables may already be set (e.g. when seeding production).
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "willowcreek-demo";
const SLUG = "willow-creek";
const IMAGES = path.join(process.cwd(), "scripts", "sample-images");

function must<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

async function getOrCreateUser() {
  const created = await db.auth.admin.createUser({ email: DEMO_EMAIL, password: DEMO_PASSWORD, email_confirm: true });
  if (created.data.user) return created.data.user.id;
  const { data } = await db.rpc("find_user_id_by_email", { p_email: DEMO_EMAIL });
  if (!data) throw new Error(created.error?.message ?? "Could not create demo user");
  await db.auth.admin.updateUserById(data, { password: DEMO_PASSWORD });
  return data as string;
}

async function upload(cemeteryId: string, folder: string, file: string) {
  const p = `${cemeteryId}/${folder}/sample-${file}`;
  must(
    await db.storage.from("photos").upload(p, readFileSync(path.join(IMAGES, file)), { contentType: "image/jpeg", upsert: true }),
    `upload ${file}`,
  );
  return p;
}

// Fictional people for the already-approved records.
const PEOPLE: [string, string, string, string][] = [
  ["Eleanor Harper", "Feb 11 1888", "Sep 3 1952", "Sep 6 1952"],
  ["Walter Harper", "Jul 2 1885", "Mar 19 1949", "Mar 22 1949"],
  ["Agnes Lindqvist", "1871", "1938", "Nov 2 1938"],
  ["Oskar Lindqvist", "1869", "1931", "Apr 14 1931"],
  ["Beatrice Fairbanks", "Jan 30 1902", "Aug 8 1977", "Aug 11 1977"],
  ["Samuel Okafor", "May 5 1931", "Dec 24 2004", "Dec 29 2004"],
  ["Ruth Okafor", "Oct 17 1934", "Jun 1 2015", "Jun 5 2015"],
  ["Clarence Dupuis", "1899", "1944", "Jul 4 1944"],
  ["Mabel Dupuis", "1903", "1990", "Feb 9 1990"],
  ["Henry Blackwood", "Apr 1 1910", "Jan 15 1968", "Jan 18 1968"],
  ["Ida Blackwood", "Nov 12 1913", "Mar 3 1999", "Mar 6 1999"],
  ["Francis Moreau", "1920", "1945", "May 30 1945"],
  ["Lucille Varga", "Sep 9 1927", "Oct 30 2011", "Nov 3 2011"],
  ["George Pemberton", "1890", "1956", "1956"],
  ["Winifred Pemberton", "1894", "1960", "Jul 1960"],
  ["Arthur Kowalski", "Mar 21 1945", "Feb 2 2019", "Feb 7 2019"],
  ["Dorothy Kowalski", "Aug 14 1948", "Apr 27 2021", "May 1 2021"],
  ["Elias Brandt", "1862", "1924", "Dec 1924"],
  ["Martha Brandt", "1866", "1929", "Jan 1929"],
  ["James Thornton", "Jun 6 1951", "Jul 19 2008", "Jul 23 2008"],
  ["Rosa Delgado", "Feb 28 1939", "Sep 14 2020", "Sep 19 2020"],
  ["Peter Delgado", "Jan 5 1936", "Nov 11 2012", "Nov 15 2012"],
  ["Florence Whitaker", "1908", "1983", "1983"],
  ["Ernest Whitaker", "1905", "1979", "1979"],
  ["Nora Callahan", "Dec 2 1918", "Jan 20 1994", "Jan 24 1994"],
  ["Patrick Callahan", "Mar 17 1915", "Oct 8 1987", "Oct 12 1987"],
  ["Viola Sutherland", "1897", "1971", "1971"],
  ["Harold Jensen", "Jul 30 1924", "Feb 2 2002", "Feb 6 2002"],
];

async function main() {
  console.log("Seeding demo cemetery…");
  const userId = await getOrCreateUser();

  // Start fresh: remove the old demo cemetery and its photos.
  const { data: old } = await db.from("cemeteries").select("id").eq("slug", SLUG).maybeSingle();
  if (old) {
    for (const folder of ["ledger", "plots"]) {
      const { data: files } = await db.storage.from("photos").list(`${old.id}/${folder}`, { limit: 1000 });
      if (files?.length) await db.storage.from("photos").remove(files.map((f) => `${old.id}/${folder}/${f.name}`));
    }
    must(await db.from("cemeteries").delete().eq("id", old.id), "delete old demo");
  }

  const cemetery = must(
    await db
      .from("cemeteries")
      .insert({
        name: "Willow Creek Cemetery",
        slug: SLUG,
        town: "Willow Creek Township (fictional)",
        description:
          "A small community cemetery established in 1859, cared for by volunteers of the Willow Creek Cemetery Association. Visitors welcome dawn to dusk.",
        contact_email: "office@willowcreek.example",
        contact_phone: "(555) 010-0199",
      })
      .select("*")
      .single(),
    "create cemetery",
  );
  must(await db.from("memberships").insert({ cemetery_id: cemetery.id, user_id: userId, role: "admin" }), "membership");

  // Lay out the grounds: A (oldest, 3×6), B (4×8), C (4×10).
  const layout: [string, number, number][] = [["A", 3, 6], ["B", 4, 8], ["C", 4, 10]];
  const plotRows = [];
  for (const [section, rows, per] of layout)
    for (let r = 1; r <= rows; r++)
      for (let p = 1; p <= per; p++)
        plotRows.push({ cemetery_id: cemetery.id, section, row_label: String(r), plot_number: String(p) });
  const plots = must(await db.from("plots").insert(plotRows).select("*"), "plots") as {
    id: string; section: string; row_label: string; plot_number: string;
  }[];
  const find = (s: string, r: number, p: number) =>
    plots.find((x) => x.section === s && x.row_label === String(r) && x.plot_number === String(p))!;

  // Approved burials in sections B and C.
  const spots: [string, number, number][] = [];
  for (let r = 1; r <= 4; r++) for (let p = 1; p <= 5; p++) spots.push(["B", r, p]);
  for (let r = 1; r <= 2; r++) for (let p = 1; p <= 4; p++) spots.push(["C", r, p]);
  const approvedAt = new Date().toISOString();
  for (let i = 0; i < PEOPLE.length; i++) {
    const [name, born, died, buried] = PEOPLE[i];
    const [s, r, p] = spots[i];
    const plot = find(s, r, p);
    const owner = `${name.split(" ").slice(-1)[0]} family`;
    must(await db.from("plots").update({ status: "occupied", owner_name: owner }).eq("id", plot.id), "plot occupied");
    must(
      await db.from("burial_records").insert({
        cemetery_id: cemetery.id, plot_id: plot.id, full_name: name, birth_date: born, death_date: died,
        burial_date: buried, section: s, row_label: String(r), plot_number: String(p), plot_owner: owner,
        status: "approved", approved_by: userId, approved_at: approvedAt,
      }),
      "record",
    );
  }

  // Sold and reserved plots, and prices on available ones.
  const sold: [string, number, number, string][] = [["B", 1, 6, "Harper family"], ["C", 3, 1, "M. Okonkwo"], ["C", 3, 2, "M. Okonkwo"], ["B", 4, 7, "R. & L. Nguyen"]];
  for (const [s, r, p, owner] of sold) await db.from("plots").update({ status: "sold", owner_name: owner }).eq("id", find(s, r, p).id);
  const reserved: [string, number, number, string][] = [["C", 4, 9, "Held for township veterans' memorial"], ["C", 4, 10, "Held for township veterans' memorial"]];
  for (const [s, r, p, note] of reserved) await db.from("plots").update({ status: "reserved", notes: note }).eq("id", find(s, r, p).id);
  await db.from("plots").update({ price_cents: 95000 }).eq("cemetery_id", cemetery.id).eq("status", "available").eq("section", "C");
  await db.from("plots").update({ price_cents: 120000 }).eq("cemetery_id", cemetery.id).eq("status", "available").eq("section", "B");

  // Section A: an old ledger page with AI drafts waiting for review.
  for (const [r, p, owner] of [[1, 1, "J. Whitcombe"], [1, 2, "J. Whitcombe"], [1, 4, "E. Pruitt"], [2, 1, "C. Abernathy"], [2, 2, "C. Abernathy"], [2, 5, "M. Gallagher"]] as [number, number, string][])
    await db.from("plots").update({ status: "sold", owner_name: owner }).eq("id", find("A", r, p).id);
  const ledgerPath = await upload(cemetery.id, "ledger", "ledger-page-1.jpg");
  const page = must(
    await db
      .from("ledger_pages")
      .insert({
        cemetery_id: cemetery.id, image_path: ledgerPath, original_filename: "ledger-page-1.jpg",
        label: "Interment book 1, page 1", status: "needs_review", ai_model: "sample data",
        ai_page_notes: "Columns: name, born, died, buried, section, row, lot, owner. Six entries; 'do.' in the owner column repeats the line above. (Sample drafts: one name has a deliberate typo for you to fix.)",
        uploaded_by: userId,
      })
      .select("*")
      .single(),
    "ledger page",
  );
  const drafts = [
    ["Josiah Whitcombe", "Mar 3 1841", "Jan 9 1903", "Jan 12 1903", "1", "1", "J. Whitcombe", null, "high"],
    ["Hannah Whitcombe", "1846", "Oct 22 1911", "Oct 25 1911", "1", "2", "J. Whitcombe", "Owner written as 'do.' (same as above).", "high"],
    ["Infant son of E. Pruitt", null, "Jun 2 1904", "Jun 3 1904", "1", "4", "E. Pruitt", "No first name recorded.", "medium"],
    ["Cornelius Abernathey", "Aug 30 1829", "Feb 14 1905", "Feb 17 1905", "2", "1", "C. Abernathy", "Surname spelling unclear.", "medium"],
    ["Mary E. Abernathy", "May 1 1833", "Dec 1 1908", "Dec 4 1908", "2", "2", "C. Abernathy", "Owner written as 'do.'.", "high"],
    ["Thos. Gallagher", "abt 1860", "Apr 18 1906", "Apr 20 1906", "2", "5", "M. Gallagher", "Birth year approximate as written.", "low"],
  ] as const;
  must(
    await db.from("burial_records").insert(
      drafts.map(([full_name, birth_date, death_date, burial_date, row_label, plot_number, plot_owner, notes, ai_confidence]) => ({
        cemetery_id: cemetery.id, ledger_page_id: page.id, full_name, birth_date, death_date, burial_date,
        section: "A", row_label, plot_number, plot_owner, notes, ai_confidence, status: "draft",
      })),
    ),
    "drafts",
  );

  // Headstone photos with (fictional) GPS on the Harper graves.
  for (const [file, idx] of [["headstone-1.jpg", 0], ["headstone-2.jpg", 1]] as [string, number][]) {
    const [s, r, p] = spots[idx];
    const plot = find(s, r, p);
    const lat = 44.0001 + idx * 0.00002, lng = -93.0001 + idx * 0.00002;
    const photoPath = await upload(cemetery.id, "plots", file);
    await db.from("plot_photos").insert({ cemetery_id: cemetery.id, plot_id: plot.id, image_path: photoPath, latitude: lat, longitude: lng, uploaded_by: userId });
    await db.from("plots").update({ latitude: lat, longitude: lng, gps_accuracy_m: 4 }).eq("id", plot.id);
  }

  // A couple of public inquiries.
  await db.from("inquiries").insert([
    { cemetery_id: cemetery.id, plot_id: find("C", 2, 6).id, name: "Dana Whitfield", email: "dana@example.com", message: "Is this plot still available? We'd like two side by side if possible." },
    { cemetery_id: cemetery.id, name: "Luis Ortega", phone: "(555) 010-0142", message: "Do you allow cremation burials in existing family plots?", status: "handled" },
  ]);

  console.log(`Done. Public page: /c/${SLUG}`);
  console.log(`Staff login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
