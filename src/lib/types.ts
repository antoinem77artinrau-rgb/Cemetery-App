export type PlotStatus = "available" | "sold" | "occupied" | "reserved";

export type Cemetery = {
  id: string;
  name: string;
  slug: string;
  town: string | null;
  description: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  public_page_enabled: boolean;
};

export type Plot = {
  id: string;
  cemetery_id: string;
  section: string;
  row_label: string;
  plot_number: string;
  status: PlotStatus;
  owner_name: string | null;
  notes: string | null;
  price_cents: number | null;
  latitude: number | null;
  longitude: number | null;
};

export type BurialRecord = {
  id: string;
  cemetery_id: string;
  ledger_page_id: string | null;
  plot_id: string | null;
  full_name: string;
  birth_date: string | null;
  death_date: string | null;
  burial_date: string | null;
  section: string | null;
  row_label: string | null;
  plot_number: string | null;
  plot_owner: string | null;
  notes: string | null;
  ai_confidence: "high" | "medium" | "low" | null;
  status: "draft" | "approved" | "rejected";
  approved_at: string | null;
};

export type LedgerPage = {
  id: string;
  cemetery_id: string;
  image_path: string;
  original_filename: string | null;
  label: string | null;
  status: "uploaded" | "reading" | "needs_review" | "done" | "failed";
  ai_error: string | null;
  ai_page_notes: string | null;
  created_at: string;
};

export type PlotPhoto = {
  id: string;
  plot_id: string;
  image_path: string;
  caption: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
};
