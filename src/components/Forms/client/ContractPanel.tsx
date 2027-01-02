"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { get, getErrorMessage, post, put, remove } from "@/utils/api";
import { dangerButton, heading, outlineButton, panel, Pill, primaryButton, Tone } from "./chrome";

interface Stage {
  label: string;
  percent: number | string;
}

interface Terms {
  scope: string | null;
  site_address: string | null;
  contract_sum: number | string | null;
  vat_included: boolean;
  stages: Stage[];
  start_date: string | null;
  completion_date: string | null;
  retention_percent: number | string | null;
  defects_months: number | string | null;
  special_terms: string | null;
  company_rep_name: string | null;
  company_rep_title: string | null;
}

interface Contract {
  id: number;
  reference: string;
  status: "draft" | "sent" | "signed" | "cancelled";
  terms: Terms;
  client_name: string | null;
  client_details: Record<string, string | null> | null;
  sent_at: string | null;
  signed_at: string | null;
  signed_name: string | null;
  signed_email: string | null;
  missing: string[];
}

interface Data {
  signing_open: boolean;
  primary: { name: string; email: string } | null;
  contracts: Contract[];
}

const STATUS: Record<Contract["status"], [string, Tone]> = {
  draft: ["Draft", "grey"],
  sent: ["Waiting for the client", "amber"],
  signed: ["Signed", "green"],
  cancelled: ["Cancelled", "red"],
};

const input =
  "w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm text-black outline-none focus:border-primary dark:border-strokedark dark:bg-boxdark dark:text-white";

const when = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });

// The API builds the document with every value escaped. It is shown in a frame
// that runs no scripts, so the admin styles do not change how it reads. The
// serial number is printed at the foot of every page.
const frame = (html: string, reference: string) =>
  `<!doctype html><meta charset="utf-8"><title>${reference}</title><style>@page{margin:18mm;@bottom-center{content:"${reference} · page " counter(page) " of " counter(pages);font:8pt sans-serif}}@media print{body{max-width:none;margin:0;padding:0}}body{font:15px/1.65 Georgia,serif;color:#111;background:#fff;max-width:720px;margin:24px auto;padding:0 20px}h2,h3{line-height:1.3}h3{margin-top:28px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 10px;text-align:left}.af-contract__pre{white-space:pre-wrap}.af-contract__head{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;border-bottom:2px solid #111;padding-bottom:14px;margin-bottom:24px}.af-contract__brand{font-size:22px;letter-spacing:6px;margin:0}.af-contract__brand span{display:block;font-size:12px;letter-spacing:1px}.af-contract__contact{font-size:13px;text-align:right;margin:0}</style>${html}`;

const ContractPanel = ({ projectId }: { projectId: number }) => {
  const base = `/projects/${projectId}/contracts`;
  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Terms | null>(null);
  const [preview, setPreview] = useState<{ reference: string; html: string } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLIFrameElement>(null);

  const load = useCallback(async () => {
    const response: any = await get(base);
    setData(response);
    const draft = (response.contracts as Contract[]).find((c) => c.status === "draft");
    setForm(draft ? draft.terms : null);
  }, [base]);

  useEffect(() => {
    load().catch((error) => setMessage({ ok: false, text: getErrorMessage(error, "The contract could not be loaded.") }));
  }, [load]);

  const run = async (action: () => Promise<any>) => {
    setBusy(true);
    setMessage(null);
    try {
      const response: any = await action();
      if (response?.message) setMessage({ ok: true, text: response.message });
      setPreview(null);
      await load();
    } catch (error) {
      setMessage({ ok: false, text: getErrorMessage(error, "That did not work. Try again.") });
    } finally {
      setBusy(false);
    }
  };

  const view = async (contract: Contract) => {
    setBusy(true);
    setMessage(null);
    try {
      // The preview shows what is on the form, so a draft is saved first.
      if (contract.status === "draft" && form) {
        await put(`${base}/${contract.id}`, form);
        await load();
      }
      const response: any = await get(`${base}/${contract.id}/document`);
      setPreview({ reference: contract.reference, html: response.html });
    } catch (error) {
      setMessage({ ok: false, text: getErrorMessage(error, "The document could not be shown.") });
    } finally {
      setBusy(false);
    }
  };

  const notice = message && (
    <p role={message.ok ? "status" : "alert"} className={`rounded-md bg-opacity-10 px-4 py-3 text-sm ${message.ok ? "bg-success text-success" : "bg-danger text-danger"}`}>
      {message.text}
    </p>
  );

  if (!data) return notice || <p className="text-sm">Loading…</p>;

  const current = data.contracts.find((c) => c.status === "draft" || c.status === "sent");
  const others = data.contracts.filter((c) => c !== current);

  const set = (key: keyof Terms, value: Terms[keyof Terms]) => setForm((f) => f && { ...f, [key]: value });
  const stage = (index: number, change: Partial<Stage>) =>
    setForm((f) => f && { ...f, stages: f.stages.map((s, i) => (i === index ? { ...s, ...change } : s)) });
  const total = form?.stages.reduce((sum, s) => sum + (Number(s.percent) || 0), 0) ?? 0;

  const field = (key: keyof Terms, label: string, type = "text", wide = false) => (
    <label className={`block text-sm font-medium text-black dark:text-white ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <input type={type} className={`${input} mt-1`} value={String(form?.[key] ?? "")} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  const area = (key: keyof Terms, label: string, rows: number) => (
    <label className="block text-sm font-medium text-black dark:text-white sm:col-span-2">
      {label}
      <textarea rows={rows} className={`${input} mt-1`} value={String(form?.[key] ?? "")} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  const showButton = (contract: Contract, text: string) => (
    <button type="button" className={outlineButton} disabled={busy} onClick={() => view(contract)}>
      {text}
    </button>
  );

  return (
    <div className="flex flex-col gap-5">
      {!data.signing_open && (
        <p className="rounded-md bg-warning bg-opacity-20 px-4 py-3 text-sm text-black dark:text-white">
          The wording is still a draft for a lawyer to check. Clients can read a contract you send, but cannot sign it yet.
        </p>
      )}
      {notice}

      {current && (
        <div className="flex flex-wrap items-center gap-3">
          <h3 className={`text-base ${heading}`}>{current.reference}</h3>
          <Pill tone={STATUS[current.status][1]}>{STATUS[current.status][0]}</Pill>
        </div>
      )}

      {current?.status === "draft" && form ? (
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => put(`${base}/${current.id}`, form));
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {area("scope", "Scope of work", 5)}
            {field("site_address", "Site address", "text", true)}
            {field("contract_sum", "Contract price (KES)", "number")}
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-black dark:text-white">
              <input type="checkbox" checked={form.vat_included} onChange={(e) => set("vat_included", e.target.checked)} />
              Price includes VAT
            </label>
            {field("start_date", "Start date", "date")}
            {field("completion_date", "Completion date", "date")}
            {field("retention_percent", "Retention (percent)", "number")}
            {field("defects_months", "Defects period (months)", "number")}
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className={`mb-2 text-sm ${heading}`}>Payment stages</legend>
            {form.stages.map((s, i) => (
              <div key={i} className="flex gap-2">
                <input aria-label={`Stage ${i + 1} name`} className={input} value={s.label} onChange={(e) => stage(i, { label: e.target.value })} />
                <input aria-label={`Stage ${i + 1} percent`} type="number" className={`${input} !w-24`} value={s.percent} onChange={(e) => stage(i, { percent: e.target.value })} />
                <button type="button" className={dangerButton} onClick={() => set("stages", form.stages.filter((_, n) => n !== i))}>
                  Remove
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className={outlineButton} disabled={form.stages.length >= 12} onClick={() => set("stages", [...form.stages, { label: "", percent: "" }])}>
                + Add stage
              </button>
              <span className={`text-sm font-medium ${total === 100 ? "text-success" : "text-danger"}`}>Total {total}%</span>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            {area("special_terms", "Special terms (optional)", 3)}
            {field("company_rep_name", "Who signs for Archflaire")}
            {field("company_rep_title", "Their title")}
          </div>

          {current.missing.length > 0 && <p className="text-sm">Still needed before sending: {current.missing.join(", ")}.</p>}
          <p className="text-sm">
            {data.primary ? `Goes to ${data.primary.name} (${data.primary.email}).` : "This project has no main client yet. Add one under People."}
          </p>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className={outlineButton} disabled={busy}>
              Save draft
            </button>
            {showButton(current, "Save and preview")}
            <button
              type="button"
              className={primaryButton}
              disabled={busy || !data.primary}
              onClick={() =>
                window.confirm(`Send this contract to ${data.primary?.name}?`) &&
                run(async () => {
                  await put(`${base}/${current.id}`, form);
                  return post(`${base}/${current.id}/send`);
                })
              }
            >
              Send to client
            </button>
            <button type="button" className={dangerButton} disabled={busy} onClick={() => window.confirm("Delete this draft?") && run(() => remove(`${base}/${current.id}`))}>
              Delete draft
            </button>
          </div>
        </form>
      ) : current ? (
        <div className={`${panel} flex flex-col gap-3 p-4 text-sm`}>
          <p>
            Sent to {current.client_name}
            {current.sent_at ? ` on ${when(current.sent_at)}` : ""}. {current.client_details ? "They have added their details." : "They have not added their details yet."}
          </p>
          <div className="flex flex-wrap gap-2">
            {showButton(current, "View contract")}
            <button type="button" className={outlineButton} disabled={busy} onClick={() => run(() => post(`${base}/${current.id}/recall`))}>
              Take back to edit
            </button>
            <button type="button" className={dangerButton} disabled={busy} onClick={() => window.confirm("Cancel this contract?") && run(() => post(`${base}/${current.id}/cancel`))}>
              Cancel contract
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="mb-3 text-sm">No contract is being prepared.</p>
          <button type="button" className={primaryButton} disabled={busy} onClick={() => run(() => post(base))}>
            + New contract
          </button>
        </div>
      )}

      {others.length > 0 && (
        <ul className="flex flex-col gap-3">
          {others.map((contract) => (
            <li key={contract.id} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4 text-sm`}>
              <div>
                <p className="flex flex-wrap items-center gap-2">
                  <span className={heading}>{contract.reference}</span>
                  <Pill tone={STATUS[contract.status][1]}>{STATUS[contract.status][0]}</Pill>
                </p>
                {contract.status === "signed" && contract.signed_at && (
                  <p>
                    Signed by {contract.signed_name} ({contract.signed_email}) on {when(contract.signed_at)}.
                  </p>
                )}
              </div>
              {showButton(contract, "View")}
            </li>
          ))}
        </ul>
      )}

      {preview && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className={`text-base ${heading}`}>{preview.reference} preview</h3>
            <div className="flex gap-2">
              <button type="button" className={primaryButton} onClick={() => sheet.current?.contentWindow?.print()}>
                Print or save as PDF
              </button>
              <button type="button" className={outlineButton} onClick={() => setPreview(null)}>
                Close preview
              </button>
            </div>
          </div>
          <iframe title={`Contract ${preview.reference}`} ref={sheet} sandbox="allow-same-origin allow-modals" srcDoc={frame(preview.html, preview.reference)} className="h-[70vh] w-full rounded-md border border-stroke bg-white dark:border-strokedark" />
        </div>
      )}
    </div>
  );
};

export default ContractPanel;
