import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

/**
 * Reads one photo of a burial ledger page with Claude and returns draft
 * records. Nothing returned here is final: every record is saved as a
 * "draft" that a person must check and approve.
 */

const DraftRecord = z.object({
  full_name: z.string().describe("Full name of the deceased exactly as written"),
  birth_date: z.string().nullable().describe("Birth date as written, or null"),
  death_date: z.string().nullable().describe("Death date as written, or null"),
  burial_date: z.string().nullable().describe("Burial / interment date as written, or null"),
  section: z.string().nullable(),
  row: z.string().nullable(),
  plot_number: z.string().nullable(),
  plot_owner: z.string().nullable().describe("Owner / purchaser of the plot, or null"),
  notes: z
    .string()
    .nullable()
    .describe("Anything else on the line (age, cause, undertaker, remarks) or doubts about the reading"),
  confidence: z.enum(["high", "medium", "low"]),
});

const PageResult = z.object({
  page_notes: z
    .string()
    .describe("One or two sentences about the page: column headings, legibility, anything skipped"),
  records: z.array(DraftRecord),
});

export type DraftRecordT = z.infer<typeof DraftRecord>;
export type PageResultT = z.infer<typeof PageResult>;

const SYSTEM_PROMPT = `You transcribe photos of old cemetery burial ledgers (often handwritten, sometimes faded, sometimes in columns with ditto marks).

For each burial entry on the page, produce one record. Rules:
- Copy names and dates as written. Do not modernize spelling or invent missing parts. Expand ditto marks (" or do.) to the value they repeat.
- Use null when a field is not on the page. Never guess a plot location or date that is not written.
- If a word is hard to read, give your best reading and explain the doubt in notes, and lower the confidence.
- confidence: "high" when every field is clearly legible, "medium" when one field is uncertain, "low" when the name itself is uncertain.
- Skip headings, totals and blank lines. Keep the records in the order they appear on the page.`;

export function aiIsConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function readLedgerPage(image: {
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
}): Promise<{ result: PageResultT; model: string }> {
  const client = new Anthropic();
  const model = process.env.CLAUDE_MODEL || "claude-opus-5-5";

  const response = await client.beta.messages.create({
    model,
    max_tokens: 16000,
    // If Claude's safety checks ever decline a page, the API retries on a
    // suitable fallback model inside the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: zodOutputFormat(PageResult).schema },
    },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
          { type: "text", text: "Transcribe every burial entry on this ledger page." },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The AI declined to read this page. Please enter the records by hand.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("The page had more entries than the AI could finish. Try photographing half a page at a time.");
  }

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { text: string }).text)
    .join("");
  const parsed = PageResult.safeParse(JSON.parse(text));
  if (!parsed.success) {
    throw new Error("The AI's answer was not in the expected format. Please try again.");
  }
  return { result: parsed.data, model };
}
