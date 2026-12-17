import { NextResponse, type NextRequest } from "next/server";
import { requireCemetery } from "@/lib/cemetery";
import { buildCsv, EXPORTS, type ExportKind } from "@/lib/export";
import { slugify } from "@/lib/format";

/** Download one CSV file: ?kind=records | plots | photos | inquiries */
export async function GET(request: NextRequest) {
  const kind = (request.nextUrl.searchParams.get("kind") || "records") as ExportKind;
  if (!(kind in EXPORTS)) return NextResponse.json({ error: "Unknown export" }, { status: 400 });
  const { supabase, cemetery } = await requireCemetery();
  const csv = await buildCsv(supabase, cemetery.id, kind);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slugify(cemetery.name)}-${EXPORTS[kind].filename}"`,
    },
  });
}
