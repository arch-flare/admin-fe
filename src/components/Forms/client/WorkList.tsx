import { heading, panel } from "./chrome";

// The 16 items in the scope of work (docs/scope/scope.md). Staff screens record
// them; the client's side of each is built one at a time. Update this list and
// the sentence under the heading when a client side lands.
const items: [string, string][] = [
  ["Instructions", "staff record"],
  ["Variations", "staff record"],
  ["Site visits", "staff record"],
  ["Weekly report", "staff record"],
  ["Invoices", "staff record"],
  ["Receipts", "staff record"],
  ["Friday email and video", "video link only, no email yet"],
  ["Set meetings", "staff set them, the client sees and joins them"],
  ["Recorded meetings", "not built, recording is off"],
  ["Agreement tracking", "staff record"],
  ["Finances", "totals per project"],
  ["Project management", "projects and updates"],
  ["Identity (KYC) documents", "client uploads, named staff check"],
  ["Work approvals", "staff record"],
  ["Chat", "client and staff chat on each project"],
  ["Attachments and contract signing", "files work, signing not built"],
];

// Closed until asked for: it is reference, not part of the daily work.
const WorkList = () => (
  <details className={panel}>
    <summary className={`cursor-pointer px-5 py-4 text-sm ${heading}`}>Scope of work: what the client portal can do so far</summary>
    <p className="border-t border-stroke px-5 pt-4 text-sm dark:border-strokedark">
      The client can see their projects, shared updates, shared files, meetings, chat and their own identity
      documents. Records marked &quot;staff record&quot; do not reach them yet.
    </p>
    <ol className="grid list-decimal gap-x-10 gap-y-2 p-5 pl-10 text-sm md:grid-cols-2">
      {items.map(([name, state]) => (
        <li key={name}>
          <span className="font-medium text-black dark:text-white">{name}</span>: {state}
        </li>
      ))}
    </ol>
  </details>
);

export default WorkList;
