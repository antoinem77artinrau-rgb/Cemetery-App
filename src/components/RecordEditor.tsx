import { approveRecord, rejectRecord, saveRecord, unapproveRecord } from "@/app/app/actions";
import type { BurialRecord } from "@/lib/types";

const CONFIDENCE: Record<string, string> = {
  high: "bg-emerald-50 border-emerald-300 text-emerald-800",
  medium: "bg-amber-50 border-amber-300 text-amber-800",
  low: "bg-red-50 border-red-300 text-red-800",
};

/** The editable form for one record, used on the review screen and record pages. */
export function RecordEditor({ record, index }: { record: BurialRecord; index?: number }) {
  const approved = record.status === "approved";
  const rejected = record.status === "rejected";
  return (
    <form
      id={`r-${record.id}`}
      className={`card space-y-3 ${approved ? "border-emerald-400" : rejected ? "opacity-60" : "border-amber-300"}`}
    >
      <input type="hidden" name="id" value={record.id} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {index !== undefined && <span className="font-semibold text-stone-500">#{index + 1}</span>}
        {approved ? (
          <span className="badge border-emerald-400 bg-emerald-50 text-emerald-800">✓ Approved</span>
        ) : rejected ? (
          <span className="badge border-stone-300 bg-stone-100">Marked “not a record”</span>
        ) : (
          <span className="badge border-amber-300 bg-amber-50 text-amber-800">Draft: please check</span>
        )}
        {record.ai_confidence && !approved && (
          <span className={`badge ${CONFIDENCE[record.ai_confidence]}`}>AI confidence: {record.ai_confidence}</span>
        )}
      </div>

      <Field name="full_name" label="Full name" value={record.full_name} required wide />
      <div className="grid grid-cols-3 gap-2">
        <Field name="birth_date" label="Born" value={record.birth_date} />
        <Field name="death_date" label="Died" value={record.death_date} />
        <Field name="burial_date" label="Buried" value={record.burial_date} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field name="section" label="Section" value={record.section} />
        <Field name="row_label" label="Row" value={record.row_label} />
        <Field name="plot_number" label="Plot" value={record.plot_number} />
      </div>
      <Field name="plot_owner" label="Plot owner" value={record.plot_owner} wide />
      <div>
        <label className="label">Notes</label>
        <textarea name="notes" defaultValue={record.notes ?? ""} rows={2} className="input" />
      </div>

      <div className="flex flex-wrap gap-2">
        {approved ? (
          <>
            <button formAction={saveRecord} className="btn">Save changes</button>
            <button formAction={unapproveRecord} className="btn-secondary">Move back to draft</button>
          </>
        ) : (
          <>
            <button formAction={approveRecord} className="btn-approve">✓ Approve</button>
            <button formAction={saveRecord} className="btn-secondary">Save draft</button>
            {!rejected && (
              <button formAction={rejectRecord} className="btn-danger">Not a record</button>
            )}
          </>
        )}
      </div>
    </form>
  );
}

function Field({
  name,
  label,
  value,
  required,
  wide,
}: {
  name: string;
  label: string;
  value: string | null;
  required?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "w-full" : ""}>
      <label className="label">{label}</label>
      <input name={name} defaultValue={value ?? ""} required={required} className="input" />
    </div>
  );
}

/** Blank form for typing a record in by hand. */
export function NewRecordForm({ ledgerPageId, action }: { ledgerPageId?: string; action: (fd: FormData) => Promise<void> }) {
  return (
    <form action={action} className="card space-y-3 border-dashed">
      <h3 className="font-semibold">Add a record by hand</h3>
      {ledgerPageId && <input type="hidden" name="ledger_page_id" value={ledgerPageId} />}
      <div>
        <label className="label">Full name</label>
        <input name="full_name" required className="input" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label">Born</label><input name="birth_date" className="input" /></div>
        <div><label className="label">Died</label><input name="death_date" className="input" /></div>
        <div><label className="label">Buried</label><input name="burial_date" className="input" /></div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label">Section</label><input name="section" className="input" /></div>
        <div><label className="label">Row</label><input name="row_label" className="input" /></div>
        <div><label className="label">Plot</label><input name="plot_number" className="input" /></div>
      </div>
      <div><label className="label">Plot owner</label><input name="plot_owner" className="input" /></div>
      <div><label className="label">Notes</label><textarea name="notes" rows={2} className="input" /></div>
      <button className="btn-secondary">Add as draft</button>
    </form>
  );
}
