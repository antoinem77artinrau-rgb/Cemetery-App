import Link from "next/link";
import { NewRecordForm } from "@/components/RecordEditor";
import { addRecord } from "../../actions";

export const metadata = { title: "Add a record" };

export default function NewRecordPage() {
  return (
    <div className="max-w-xl space-y-4">
      <Link href="/app/records" className="text-sm underline">← All records</Link>
      <p className="text-sm text-stone-600">
        Use this for burials that aren&apos;t in a ledger book. The record starts as a draft until you approve it.
      </p>
      <NewRecordForm action={addRecord} />
    </div>
  );
}
