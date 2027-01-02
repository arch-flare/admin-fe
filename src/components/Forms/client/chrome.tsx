// The pieces every Clients screen shares, so they look and move the same way.
import Link from "next/link";
import { accountLabel, Client } from "./shared";

export const panel =
  "rounded-lg border border-stroke bg-white shadow-default dark:border-strokedark dark:bg-boxdark";

export const heading = "font-semibold text-black dark:text-white";

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50";

export const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-md border border-stroke bg-white px-3 py-1.5 text-sm font-medium text-black hover:border-primary hover:text-primary disabled:opacity-50 dark:border-strokedark dark:bg-boxdark dark:text-white";

export const dangerButton =
  "inline-flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger hover:bg-opacity-10 disabled:opacity-50";

export type Tone = "green" | "amber" | "red" | "blue" | "grey";

const tones: Record<Tone, string> = {
  green: "bg-success bg-opacity-10 text-success",
  amber: "bg-warning bg-opacity-20 text-black dark:text-white",
  red: "bg-danger bg-opacity-10 text-danger",
  blue: "bg-primary bg-opacity-10 text-primary dark:text-white",
  grey: "bg-stroke text-black dark:bg-strokedark dark:text-white",
};

export const Pill = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
);

export const AccountPill = ({ client }: { client: Client }) => {
  const tone: Tone = client.disabled_at
    ? "red"
    : ({ active: "green", invited: "blue", expired: "amber", not_invited: "grey" } as const)[client.account_status];

  return <Pill tone={tone}>{accountLabel(client)}</Pill>;
};

export const Avatar = ({ name, large }: { name: string; large?: boolean }) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center rounded-full bg-primary bg-opacity-10 font-semibold uppercase text-primary dark:text-white ${large ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm"}`}
  >
    {name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")}
  </span>
);

interface Crumb {
  label: string;
  href?: string;
  onClick?: (e: React.MouseEvent) => void;
}

// Where you are, and one click back to anywhere above it.
export const Trail = ({ crumbs }: { crumbs: Crumb[] }) => (
  <nav aria-label="Breadcrumb">
    <ol className="flex flex-wrap items-center gap-2 text-sm">
      {crumbs.map((crumb, index) => (
        <li key={crumb.label + index} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden="true">/</span>}
          {crumb.href ? (
            <Link href={crumb.href} onClick={crumb.onClick} className="font-medium hover:text-primary">
              {crumb.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-black dark:text-white">
              {crumb.label}
            </span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);

export const Tabs = ({
  label,
  tabs,
  open,
  onOpen,
}: {
  label: string;
  tabs: [string, string][];
  open: string;
  onOpen: (key: string) => void;
}) => (
  <div role="group" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-stroke dark:border-strokedark">
    {tabs.map(([key, text]) => (
      <button
        key={key}
        type="button"
        aria-pressed={open === key}
        onClick={() => onOpen(key)}
        className={`whitespace-nowrap border-b-2 pb-3 text-sm font-medium ${open === key ? "border-primary text-primary" : "border-transparent text-body hover:text-black dark:text-bodydark dark:hover:text-white"}`}
      >
        {text}
      </button>
    ))}
  </div>
);

// Changes the address without a new history entry, so a reload lands in the same place.
export const keepInAddress = (values: Record<string, string>) => {
  const address = new URL(window.location.href);
  Object.entries(values).forEach(([key, value]) => address.searchParams.set(key, value));
  window.history.replaceState(null, "", address);
};
