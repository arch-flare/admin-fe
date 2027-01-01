import { card, cardHeader } from "../project/ui";

// The 16 items in the scope of work (docs/scope/scope.md). Staff screens record
// them; the client's side of each is built one at a time.
const items: [string, string][] = [
  ["Instructions", "staff record"],
  ["Variations", "staff record"],
  ["Site visits", "staff record"],
  ["Weekly report", "staff record"],
  ["Invoices", "staff record"],
  ["Receipts", "staff record"],
  ["Friday email and video", "video link only, no email yet"],
  ["Set meetings", "staff record"],
  ["Recorded meetings", "recording link only"],
  ["Agreement tracking", "staff record"],
  ["Finances", "totals per project"],
  ["Project management", "projects and updates"],
  ["Identity (KYC) documents", "client uploads, named staff check"],
  ["Work approvals", "staff record"],
  ["Chat", "staff message log, not a chat yet"],
  ["Attachments and contract signing", "files work, signing not built"],
];

const WorkList = () => (
  <div className={card}>
    <h2 className={cardHeader}>Scope of work</h2>
    <p className="px-6.5 pt-4 text-sm">
      The client can see their projects, shared updates and shared files. Nothing else here reaches them yet.
    </p>
    <ol className="grid list-decimal gap-x-10 gap-y-2 p-6.5 pl-11 text-sm md:grid-cols-2">
      {items.map(([name, state]) => (
        <li key={name}>
          <span className="font-medium text-black dark:text-white">{name}</span>: {state}
        </li>
      ))}
    </ol>
  </div>
);

export default WorkList;
