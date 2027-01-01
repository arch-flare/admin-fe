"use client";

import { useCallback, useEffect, useState } from "react";
import { blob, download, get, getErrorMessage, post, put, remove } from "@/utils/api";
import { button, card, cardHeader, errorBox, input, linkButton, noticeBox } from "../project/ui";

interface IdentityFile {
  id: number;
  name: string;
  size: number;
  mime: string;
  current: boolean;
  sent_at: string;
}

interface Paper {
  slot: string;
  name: string;
  other: boolean;
  required: boolean;
  state: "to_send" | "waiting" | "approved" | "rejected";
  // Only checkers get the rest.
  version: number;
  method: string | null;
  reason: string | null;
  note: string | null;
  checked_name: string | null;
  name_differs: boolean;
  decided_at: string | null;
  decided_by: string | null;
  files?: IdentityFile[];
}

interface Data {
  is_checker: boolean;
  main_client: boolean;
  consent_open: boolean;
  has_consent: boolean;
  papers: Paper[];
  history: { id: number; action: string; actor: string | null; kind: string | null; created_at: string }[];
}

const states = { to_send: "Not sent", waiting: "Waiting for a check", approved: "Approved", rejected: "Returned" };

export const identityActions: Record<string, string> = {
  "identity.sent": "Identity paper sent",
  "identity.withdrawn": "Identity paper taken back",
  "identity.approved": "Identity paper approved",
  "identity.rejected": "Identity paper returned",
  "identity.seen": "Identity paper seen in person",
  "identity.reopened": "Identity paper asked for again",
  "identity.required": "Identity paper requirement changed",
  "identity.opened": "Identity file opened",
  "identity.erased": "Identity files erased",
  "identity.removed": "Identity document removed",
  "identity.checker_changed": "Identity checker changed",
};

const day = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });

const dangerLink = "text-sm font-medium text-danger hover:underline disabled:opacity-50";

const IdentityPanel = ({ clientId }: { clientId: number }) => {
  const url = `/clients/${clientId}/identity`;
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The version it was opened at: a paper that has moved on never shows an old copy.
  const [preview, setPreview] = useState<{ slot: string; version: number; src: string; image: boolean; name: string } | null>(null);
  // The paper a refusal is about, so the message sits beside it.
  const [failed, setFailed] = useState<string | null>(null);
  const [how, setHow] = useState("");
  const [label, setLabel] = useState("");

  const load = useCallback(async () => {
    try {
      setData((await get(url)) as unknown as Data);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load identity documents."));
    }
  }, [url]);

  useEffect(() => {
    load();
  }, [load]);

  // The open copy is dropped from memory when it is closed or the page is left.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.src);
  }, [preview]);

  const run = async (action: () => Promise<any>, after?: () => void, slot?: string) => {
    setBusy(true);
    setError(null);
    setFailed(slot ?? null);
    setNotice(null);

    try {
      const response = await action();
      setNotice(response?.message ?? null);
      after?.();
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      // A refused change usually means the paper moved on: close what is open, so
      // nobody decides on a copy they have not seen, and look again.
      setPreview(null);
      await load();
      setBusy(false);
    }
  };

  const path = (paper: Paper) => `${url}/papers/${paper.slot}`;

  const decide = (paper: Paper, decision: string, question?: string) => {
    let words: string | null = null;

    if (question) {
      words = window.prompt(question);
      if (!words) return;
    } else if (!window.confirm(`Approve ${paper.name}?`)) {
      return;
    }

    run(() => post(`${path(paper)}/decision`, { decision, words, version: paper.version }), undefined, paper.slot);
  };

  const erase = (paper: Paper) => {
    const reason = window.prompt(`Erase every file for ${paper.name} now? This cannot be undone. Give the reason.`);
    if (reason) run(() => post(`${path(paper)}/erase`, { reason, version: paper.version }), undefined, paper.slot);
  };

  const open = async (paper: Paper, file: IdentityFile) => {
    setError(null);
    setFailed(paper.slot);

    try {
      // Phone photos in HEIC do not show in every browser, so they are saved instead.
      if (file.mime === "image/heic" || file.mime === "image/heif") {
        await download(`/identity/files/${file.id}`, file.name);
        return;
      }

      const contents = await blob(`/identity/files/${file.id}`);
      setPreview({ slot: paper.slot, version: paper.version, src: URL.createObjectURL(contents), image: file.mime.startsWith("image/"), name: file.name });
    } catch (err) {
      setError(getErrorMessage(err, "Could not open this file."));
    }
  };

  const upload = (paper: Paper, event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const files = Array.from((form.elements.namedItem("files") as HTMLInputElement).files ?? []);
    const body = new FormData();
    files.forEach((file) => body.append("files[]", file));
    body.append("version", String(paper.version));
    body.append("how", how);
    run(() => post(`${path(paper)}/files`, body, { timeout: 0 }), () => form.reset(), paper.slot);
  };

  if (!data) {
    return (
      <div className={card}>
        <h2 className={cardHeader}>Identity documents</h2>
        <div className="p-6.5">{error ? <div className={errorBox} role="alert">{error}</div> : <p>Loading...</p>}</div>
      </div>
    );
  }

  return (
    // Nothing here is recorded by analytics.
    <div className={`${card} ph-no-capture`}>
      <h2 className={cardHeader}>Identity documents</h2>
      <div className="flex flex-col gap-4 p-6.5">
        {error && !data.papers.some((paper) => paper.slot === failed) && <div className={errorBox} role="alert">{error}</div>}
        {notice && <div className={noticeBox} role="status">{notice}</div>}
        {!data.is_checker && <p className="text-sm">Only an identity checker can open the papers or change anything.</p>}
        {!data.main_client && <p className="text-sm">This person is not the main client on an unfinished project, so nothing can be sent.</p>}
        {!data.consent_open && <p className="text-sm">Uploads are closed until the consent wording is set.</p>}

        {data.is_checker && data.main_client && data.consent_open && !data.has_consent && (
          <div>
            <label htmlFor="identity-how" className="mb-1 block text-sm font-medium text-black dark:text-white">
              Before uploading for them: how did the client agree?
            </label>
            <input id="identity-how" className={input} maxLength={255} value={how} onChange={(e) => setHow(e.target.value)} />
          </div>
        )}

        <ul className="divide-y divide-stroke dark:divide-strokedark">
          {data.papers.map((paper) => (
            <li key={paper.slot} className="flex flex-col gap-2 py-4">
              <p className="font-medium text-black dark:text-white">
                {paper.name}
                <span className="ml-2 text-xs uppercase text-primary">{states[paper.state]}</span>
                <span className="ml-2 text-xs">{paper.required ? "Required" : "Optional"}</span>
              </p>

              {error && failed === paper.slot && <div className={errorBox} role="alert">{error}</div>}

              {data.is_checker && (
                <>
                  <p className="text-sm">
                    {[
                      paper.decided_at && `${paper.decided_by ?? "Staff"}, ${day(paper.decided_at)}`,
                      paper.method === "in_person" && "Seen in person",
                      paper.reason && `Reason: ${paper.reason}`,
                      paper.note && `Note: ${paper.note}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {paper.name_differs && (
                    <p className="text-sm font-medium text-danger">Name differs: checked as {paper.checked_name}.</p>
                  )}

                  {paper.files && paper.files.length > 0 && (
                    <ul className="text-sm">
                      {paper.files.map((file) => (
                        <li key={file.id} className="flex flex-wrap gap-3 py-1">
                          <button type="button" className={`${linkButton} break-all text-left`} onClick={() => open(paper, file)}>
                            Open {file.name}
                          </button>
                          <span>
                            {day(file.sent_at)}
                            {!file.current && " (old copy)"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {preview?.slot === paper.slot && preview.version === paper.version && (
                    <div className="flex flex-col gap-2">
                      {preview.image ? (
                        // A blob held in memory, so next/image cannot be used.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={preview.src} alt={preview.name} className="max-h-[70vh] w-full object-contain" />
                      ) : (
                        <iframe src={preview.src} title={preview.name} className="h-[70vh] w-full rounded border border-stroke" />
                      )}
                      <button type="button" className={`${linkButton} self-start`} onClick={() => setPreview(null)}>
                        Close
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-4">
                    {paper.state === "waiting" && (
                      <>
                        <button type="button" className={linkButton} disabled={busy} onClick={() => decide(paper, "approve")}>Approve</button>
                        <button type="button" className={dangerLink} disabled={busy} onClick={() => decide(paper, "reject", "Why is it returned? The client will see this.")}>Return</button>
                      </>
                    )}
                    {paper.state !== "approved" && (
                      <button type="button" className={linkButton} disabled={busy} onClick={() => decide(paper, "in_person", "Note what you saw in person.")}>Seen in person</button>
                    )}
                    {paper.state === "approved" && (
                      <button type="button" className={linkButton} disabled={busy} onClick={() => decide(paper, "reopen", "Why is it needed again? The client will see this.")}>Ask again</button>
                    )}
                    {paper.slot !== "id" && (
                      <button type="button" className={linkButton} disabled={busy} onClick={() => run(() => put(path(paper), { required: !paper.required }), undefined, paper.slot)}>
                        {paper.required ? "Make optional" : "Make required"}
                      </button>
                    )}
                    {!!paper.files?.length && (
                      <button type="button" className={dangerLink} disabled={busy} onClick={() => erase(paper)}>Erase files now</button>
                    )}
                    {paper.other && (
                      <button type="button" className={dangerLink} disabled={busy} onClick={() => window.confirm(`Remove ${paper.name} and its files?`) && run(() => remove(path(paper)), undefined, paper.slot)}>
                        Remove
                      </button>
                    )}
                  </div>

                  {data.main_client && data.consent_open && paper.state !== "approved" && (
                    <form onSubmit={(e) => upload(paper, e)} className="flex flex-wrap items-center gap-3 text-sm">
                      <label htmlFor={`files-${paper.slot}`}>Upload for them</label>
                      <input id={`files-${paper.slot}`} name="files" type="file" className="w-full min-w-0 sm:w-auto" multiple required accept=".pdf,.jpg,.jpeg,.png,.heic,.heif" />
                      <button type="submit" className={linkButton} disabled={busy}>Upload {paper.name}</button>
                    </form>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>

        {data.is_checker && (
          <>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => post(`${url}/papers`, { label }), () => setLabel(""));
              }}
            >
              <div className="flex-1">
                <label htmlFor="identity-other" className="mb-1 block text-sm font-medium text-black dark:text-white">Ask for another document</label>
                <input id="identity-other" className={input} maxLength={100} required value={label} onChange={(e) => setLabel(e.target.value)} />
              </div>
              <button type="submit" className={button} disabled={busy}>Ask</button>
            </form>

            {data.history.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-primary">History</summary>
                <ul className="divide-y divide-stroke dark:divide-strokedark">
                  {data.history.map((row) => (
                    <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                      <span className="text-black dark:text-white">
                        {identityActions[row.action] ?? row.action}
                        {row.kind && ` (${row.kind.replace("_", " ")})`}
                      </span>
                      <span>{row.actor ?? "System"} · {day(row.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default IdentityPanel;
