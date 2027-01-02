"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { get, getErrorMessage, post, put, remove } from "@/utils/api";
import { errorBox, input, linkButton } from "../project/ui";
import { dangerButton, outlineButton, Pill, primaryButton, Tone } from "./chrome";

type Input = "text" | "textarea" | "money" | "number" | "date" | "datetime-local" | "url" | "invoice" | "minutes" | "select";

interface Extra {
  default?: string;
  options?: Record<string, string>;
  // Shown only while another field has this value.
  when?: [string, string];
}

interface RecordType {
  label: string;
  stage: string;
  one: string;
  fields: Record<string, [string, Input, boolean, Extra?]>;
}

interface Item {
  id: number;
  reference: string | null;
  title: string;
  body: string | null;
  status: string;
  amount: number | null;
  balance: number | null;
  extra_days: number | null;
  happens_at: string | null;
  link: string | null;
  reason: string | null;
  parent_id: number | null;
  place: string | null;
  minutes: number | null;
  editable: boolean;
  deletable: boolean;
  joinable: boolean;
  next: string[];
}

interface Data {
  types: Record<string, RecordType>;
  video_ready: boolean;
  waiting: Partial<Record<string, number>>;
  records: Item[];
  invoices: { id: number; label: string }[];
  finance: Record<"contract" | "variations" | "invoiced" | "paid" | "owing", number>;
}

// Verbs for the buttons that move a record on.
const moves: Record<string, string> = {
  acknowledged: "Acknowledge",
  closed: "Close",
  sent: "Mark sent",
  approved: "Approve",
  declined: "Decline",
  cancelled: "Cancel it",
  done: "Mark done",
  published: "Publish",
  ready: "Mark ready",
  draft: "Back to draft",
  held: "Mark held",
  signed: "Mark signed",
  replaced: "Mark replaced",
  changes_requested: "Ask for changes",
  submitted: "Submit again",
  received: "Received again",
  rejected: "Reject",
  voided: "Void",
};

const needsReason = ["rejected", "changes_requested"];

// The word is always shown; the colour only helps the eye.
const tone = (status: string): Tone => {
  if (["approved", "done", "held", "signed", "published", "received", "closed", "acknowledged", "paid"].includes(status)) return "green";
  if (["rejected", "declined", "voided", "cancelled"].includes(status)) return "red";
  if (["draft", "replaced"].includes(status)) return "grey";
  return "amber";
};

// The client's journey (docs/scope/scope.md), in order, and the tabs in each step.
const stages: { key: string; label: string; types: string[] }[] = [
  { key: "settling", label: "Settling in", types: ["agreement", "identity"] },
  { key: "weekly", label: "Every week", types: ["site_visit", "weekly_report", "friday_update"] },
  { key: "decisions", label: "Decisions", types: ["instruction", "approval", "variation"] },
  { key: "money", label: "Money", types: ["invoice", "payment"] },
  { key: "talking", label: "Talking", types: ["meeting", "message"] },
];

const allTypes = stages.flatMap((stage) => stage.types);

// The place is kept in the address, so a reload or a shared link lands on it.
const firstType = () => {
  const asked = new URLSearchParams(window.location.search).get("record");

  return asked && allTypes.includes(asked) ? asked : "agreement";
};

const badge = (count: number) =>
  count > 0 && (
    <span className="ml-2 rounded-full bg-warning px-2 py-0.5 text-xs font-medium text-black">
      {count}
      <span className="sr-only"> waiting</span>
    </span>
  );

const words = (value: string) => value.replace(/_/g, " ");

const money = (value: number) =>
  `KES ${value.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const when = (value: string) =>
  new Date(value).toLocaleString("en-GB", value.endsWith("00:00") ? { dateStyle: "medium" } : { dateStyle: "medium", timeStyle: "short" });

const blank = (type: RecordType, item?: Item, videoReady = true) =>
  Object.fromEntries(
    Object.entries(type.fields).map(([name, [, kind, , extra]]) => {
      // Without video set up, a new meeting starts as held somewhere else.
      const fallback = name === "place" && !videoReady ? "0" : (extra?.default ?? "");
      const value = item ? item[name as keyof Item] : fallback;
      return [name, value == null ? "" : kind === "date" ? String(value).slice(0, 10) : String(value)];
    }),
  );

interface Props {
  projectId: number;
  clientId: number;
  // Told when a call starts and stops, so leaving this view can ask first.
  onCall?: (calling: boolean) => void;
}

const RecordsPanel = ({ projectId, clientId, onCall }: Props) => {
  const [type, setType] = useState(firstType);
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [call, setCall] = useState<{ id: number; title: string; url: string } | null>(null);
  const callBox = useRef<HTMLDivElement>(null);
  // The old identity notes are for checkers only. Null until we know.
  const [checker, setChecker] = useState<boolean | null>(null);
  // A slow answer for another tab must not replace this one.
  const latest = useRef(0);
  const url = `/projects/${projectId}/records`;

  useEffect(() => {
    get("/identity", { count: 1 })
      .then((response: any) => setChecker(response.is_checker))
      .catch(() => setChecker(false));
  }, []);

  const load = useCallback(async () => {
    if (type === "identity" && checker !== true) {
      // An old link to the tab lands on agreements, without asking and being refused.
      if (checker === false) setType("agreement");
      return;
    }

    const request = ++latest.current;

    try {
      const response: any = await get(url, { type, client_id: clientId });
      if (request !== latest.current) return;
      setData(response);
    } catch (err) {
      if (request === latest.current) setError(getErrorMessage(err, "Could not load these records."));
    }
  }, [url, type, clientId, checker]);

  useEffect(() => {
    load();
  }, [load]);

  const calling = call !== null;

  useEffect(() => {
    onCall?.(calling);
    if (!calling) return;

    // The call opens above the list, often off screen.
    callBox.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // A reload or a closed tab would drop it: the browser asks first.
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [calling, onCall]);

  // The form stays closed unless a button asks for it filled in.
  const choose = (next: string, values: Record<string, string> | null = null) => {
    // The open tab would be cleared and never loaded again.
    if (next === type) return;
    if (call && !window.confirm("This ends your call. Leave it?")) return;

    const address = new URL(window.location.href);
    address.searchParams.set("record", next);
    window.history.replaceState(null, "", address);
    setType(next);
    setForm(values);
    setEditing(null);
    setCall(null);
    setError(null);
    setData((current) => current && { ...current, records: [] });
  };

  const run = async (action: () => Promise<any>, after?: () => void) => {
    setBusy(true);
    setError(null);

    try {
      await action();
      after?.();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return error ? <div className={errorBox} role="alert">{error}</div> : <p>Loading...</p>;
  }

  const current = data.types[type];

  const reset = () => {
    setEditing(null);
    setForm(null);
  };

  const stage = stages.find((s) => s.types.includes(type)) ?? stages[0];
  const waitingIn = (types: string[]) => types.reduce((sum, key) => sum + (data.waiting[key] ?? 0), 0);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const body = { ...form, type, client_id: clientId };
    run(() => (editing ? put(`${url}/${editing}`, body) : post(url, body)), reset);
  };

  const move = (item: Item, status: string) => {
    let reason: string | null = null;

    if (needsReason.includes(status)) {
      reason = window.prompt("Why?");
      if (!reason) return;
    } else if (!window.confirm(`${moves[status] ?? status}: ${item.title}?`)) {
      return;
    }

    run(
      () => post(`${url}/${item.id}/status`, { status, reason }),
      () => {
        reset();
        // A held or cancelled meeting has no call to stay in.
        if (call?.id === item.id) setCall(null);
      },
    );
  };

  const join = async (item: Item) => {
    setBusy(true);
    setError(null);

    try {
      const response: any = await post(`${url}/${item.id}/join`, {});
      setCall({ id: item.id, title: item.title, url: response.url });
    } catch (err) {
      setError(getErrorMessage(err, "Could not join. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const field = (name: string, [label, kind, required, extra]: [string, Input, boolean, Extra?]) => {
    if (extra?.when && form?.[extra.when[0]] !== extra.when[1]) return null;

    const id = `record-${projectId}-${name}`;
    const props = {
      id,
      className: input,
      required,
      value: form?.[name] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm({ ...form, [name]: e.target.value }),
    };

    return (
      <div key={name} className={kind === "textarea" ? "md:col-span-2" : ""}>
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-black dark:text-white">
          {label}
          {!required && !extra?.default && " (optional)"}
        </label>
        {kind === "textarea" ? (
          <textarea {...props} rows={3} />
        ) : kind === "select" ? (
          <select {...props}>
            {Object.entries(extra?.options ?? {}).map(([value, text]) => (
              <option key={value} value={value} disabled={name === "place" && value === "1" && !data.video_ready && props.value !== "1"}>
                {text}
              </option>
            ))}
          </select>
        ) : kind === "invoice" ? (
          <select {...props}>
            <option value="">Choose an invoice</option>
            {data.invoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={kind === "money" || kind === "number" || kind === "minutes" ? "number" : kind}
            min={kind === "minutes" ? 15 : undefined}
            max={kind === "minutes" ? 240 : undefined}
            step={kind === "money" ? "0.01" : undefined}
          />
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {waitingIn(allTypes) === 0 ? "Nothing is waiting for action." : "The numbers show what is waiting for action."}
      </p>

      <nav aria-label="Client journey">
        <ol className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {stages.map((step, index) => (
            <li key={step.key}>
              <button
                type="button"
                aria-current={step.key === stage.key ? "step" : undefined}
                disabled={busy}
                // Opens the first tab in the step that needs action.
                onClick={() =>
                  step.key !== stage.key && choose(step.types.find((key) => data.waiting[key]) ?? step.types[0])
                }
                className={`w-full border-b-4 px-3 py-2 text-left text-sm font-medium ${step.key === stage.key ? "border-primary text-primary" : "border-stroke text-black dark:border-strokedark dark:text-white"}`}
              >
                {index + 1}. {step.label}
                {badge(waitingIn(step.types))}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of record">
        {stage.types.filter((key) => key !== "identity" || checker).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === type}
            // A save still finishing would reload the old tab over the new one.
            disabled={busy}
            onClick={() => choose(key)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${key === type ? "border-primary bg-primary text-white" : "border-stroke text-black dark:border-strokedark dark:text-white"}`}
          >
            {data.types[key].label}
            {badge(data.waiting[key] ?? 0)}
          </button>
        ))}
      </div>
      {!form && type !== "identity" && (
        <button type="button" className={primaryButton} onClick={() => setForm(blank(current, undefined, data.video_ready))}>
          + Add {current.one}
        </button>
      )}
      </div>

      {stage.key === "money" && (
        <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
          {Object.entries({
            "Contract value": data.finance.contract,
            "Approved variations": data.finance.variations,
            Invoiced: data.finance.invoiced,
            Paid: data.finance.paid,
            Owing: data.finance.owing,
          }).map(([label, value]) => (
            <div key={label} className="rounded border border-stroke p-3 dark:border-strokedark">
              <dt>{label}</dt>
              <dd className="font-medium text-black dark:text-white">{money(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {error && <div className={errorBox} role="alert">{error}</div>}

      {type === "identity" && (
        <p className="text-sm">
          These are old notes, for checkers only. Identity papers are now checked on the{" "}
          <Link href={`/clients/${clientId}?section=identity`} className={linkButton}>client page</Link>.
        </p>
      )}

      {form && (
        <form onSubmit={save} className="grid gap-3 rounded border border-stroke p-4 dark:border-strokedark md:grid-cols-2">
          {Object.entries(current.fields).map(([name, definition]) => field(name, definition))}
          <div className="flex gap-4 md:col-span-2">
            <button type="submit" className={primaryButton} disabled={busy}>
              {editing ? "Save changes" : "Add"}
            </button>
            <button type="button" className={outlineButton} onClick={reset}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {type === "meeting" && !data.video_ready && (
        <p className="text-sm">Video is not set up yet, so meetings can only be held somewhere else.</p>
      )}

      {call && (
        // Room is left for the fixed header when scrolled to.
        <div ref={callBox} className="flex scroll-mt-24 flex-col gap-2">
          <p className="font-medium text-black dark:text-white">{call.title}</p>
          <iframe
            src={call.url}
            title={`Video call: ${call.title}`}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="h-[70vh] min-h-[420px] w-full rounded border border-stroke bg-black dark:border-strokedark"
          />
          <div className="flex gap-4">
            <a href={call.url} target="_blank" rel="noopener noreferrer" className={linkButton}>
              Call not showing? Open it in a new tab
            </a>
            <button type="button" className={linkButton} onClick={() => setCall(null)}>
              Leave the call
            </button>
          </div>
        </div>
      )}

      {data.records.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stroke p-8 text-center dark:border-strokedark">Nothing recorded yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.records.map((item) => (
            <li key={item.id} className="rounded-lg border border-stroke p-4 dark:border-strokedark">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium text-black dark:text-white">
                  {item.reference && `${item.reference} · `}
                  {item.title}
                </p>
                <span className="capitalize">
                  <Pill tone={tone(item.status)}>{words(item.status)}</Pill>
                </span>
              </div>
              <p className="text-sm">
                {[
                  item.amount != null && money(item.amount),
                  item.balance != null && (item.balance ? `${money(item.balance)} owing` : "Paid in full"),
                  item.parent_id && data.invoices.find((i) => i.id === item.parent_id)?.label,
                  item.extra_days != null && `${item.extra_days} extra days`,
                  item.happens_at && when(item.happens_at),
                  item.minutes != null && `${item.minutes} minutes`,
                  item.place != null && (item.place === "1" ? "In Archflaire" : "Somewhere else"),
                  item.reason && `Reason: ${item.reason}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {item.body && <p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>}
              <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
                {item.joinable && (
                  <button type="button" className={outlineButton} disabled={busy} onClick={() => join(item)}>
                    Join
                  </button>
                )}
                {item.link && (
                  <a href={item.link} target="_blank" rel="noopener noreferrer" className={outlineButton}>
                    Open link
                  </a>
                )}
                {type !== "identity" && item.next.map((status) => (
                  <button key={status} type="button" className={outlineButton} disabled={busy} onClick={() => move(item, status)}>
                    {moves[status] ?? status}
                  </button>
                ))}
                {type === "invoice" && !!item.balance && (
                  <button
                    type="button"
                    className={outlineButton}
                    disabled={busy}
                    onClick={() =>
                      choose("payment", { ...blank(data.types.payment), parent_id: String(item.id), amount: String(item.balance) })
                    }
                  >
                    Record payment
                  </button>
                )}
                {type !== "identity" && item.editable && (
                  <button
                    type="button"
                    className={outlineButton}
                    onClick={() => {
                      setEditing(item.id);
                      setForm(blank(current, item));
                    }}
                  >
                    Edit
                  </button>
                )}
                {type !== "identity" && item.deletable && (
                  <button
                    type="button"
                    className={`${dangerButton} ml-auto`}
                    disabled={busy}
                    onClick={() => window.confirm(`Delete ${item.title}?`) && run(() => remove(`${url}/${item.id}`), reset)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default RecordsPanel;
