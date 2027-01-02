"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { get, getErrorMessage, post } from "@/utils/api";
import {
  button,
  card,
  cardHeader,
  errorBox,
  input,
  linkButton,
  noticeBox,
} from "@/components/Forms/project/ui";
import useEmailSummary, { refreshEmailSummary } from "@/hooks/useEmailSummary";

const typeLabel = {
  client_invitation: "Invitation",
  client_notice: "Client notice",
  client_password_reset: "Client password reset",
  staff_password_reset: "Staff password reset",
  account_password_reset: "Account password reset",
  staff_list_changed: "Staff list alert",
  email_changed: "Email changed alert",
  password_changed: "Password changed alert",
  client_files_added: "New files for client",
  staff_files_uploaded: "Client uploaded files",
  client_meeting_invited: "Meeting invite",
  client_meeting_changed: "Meeting changed",
  client_meeting_cancelled: "Meeting cancelled",
  client_meeting_reminder: "Meeting reminder",
  staff_meeting_waiting: "Client waiting",
  client_chat_unread: "Unread chat",
  staff_chat_unread: "Unread client chat",
  client_identity_action: "Identity needs action",
  client_identity_done: "Identity complete",
  staff_identity_waiting: "Identity waiting",
  client_contract_ready: "Contract ready",
  staff_contract_signed: "Contract signed",
  staff_identity_checkers: "Identity checkers changed",
};

const statusLabel = {
  queued: "Queued",
  sent: "Sent",
  delivered: "Delivered",
  bounced: "Bounced",
  failed: "Failed",
  cancelled: "Cancelled",
};

interface EmailRow {
  id: number;
  type: keyof typeof typeLabel;
  status: keyof typeof statusLabel;
  recipient_name: string | null;
  recipient_email: string;
  subject: string;
  project: string | null;
  attempts: number;
  last_error: string | null;
  queued_at: string;
  next_attempt_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  bounced_at: string | null;
  failed_at: string | null;
  replaced: boolean;
  can_retry: boolean;
  can_dismiss: boolean;
  dismissed_at: string | null;
}

type Action = "retry" | "dismiss";

const emptyFilters = { status: "", type: "", q: "" };

const when = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const times = (email: EmailRow): [string, string | null][] => [
  ["Queued", email.queued_at],
  ["Next try", email.status === "queued" ? email.next_attempt_at : null],
  ["Sent", email.sent_at],
  ["Delivered", email.delivered_at],
  ["Bounced", email.bounced_at],
  ["Failed", email.failed_at],
  ["Dismissed", email.dismissed_at],
];

const EmailLog = () => {
  const [emails, setEmails] = useState<EmailRow[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  // The row and action in progress. One at a time.
  const [busy, setBusy] = useState<{ id: number; action: Action } | null>(
    null,
  );
  const { stalled } = useEmailSummary();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    // A slower, older request must not overwrite a newer one.
    const request = ++latest.current;
    setLoading(true);

    try {
      const response: any = await get("/emails", { ...filters, page });
      if (request !== latest.current) return;

      setEmails(response.emails.data);
      setLastPage(response.emails.last_page);
      // Keeps the warning and the menu count in step with the list.
      refreshEmailSummary();
    } catch (err) {
      if (request !== latest.current) return;

      setEmails([]);
      setError(getErrorMessage(err, "Could not load the email log."));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const filter = (change: Partial<typeof emptyFilters>) => {
    setError(null);
    setNotice(null);
    setPage(1);
    setFilters((current) => ({ ...current, ...change }));
  };

  const goTo = (next: number) => {
    setError(null);
    setNotice(null);
    setPage(next);
  };

  const act = async (email: EmailRow, action: Action) => {
    setBusy({ id: email.id, action });
    setError(null);
    setNotice(null);

    try {
      const response: any = await post(`/emails/${email.id}/${action}`);
      setNotice(response.message);
    } catch (err) {
      setError(getErrorMessage(err, "That did not work. Try again."));
    } finally {
      await load();
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className={noticeBox} role="status">
          {notice}
        </div>
      )}

      {stalled > 0 && (
        <div className={errorBox} role="alert">
          {stalled === 1 ? "An email is" : `${stalled} emails are`} more than 10
          minutes late. Background sending may have stopped. Ask whoever looks
          after the server to check the cron job.
        </div>
      )}

      <div className={card}>
        <h3 className={cardHeader}>Emails</h3>
        <div className="p-6.5">
          <form
            className="mb-4 flex flex-wrap items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              filter({ q: search.trim() });
            }}
          >
            <select
              className={`${input} max-w-48`}
              aria-label="Status"
              value={filters.status}
              onChange={(e) => filter({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className={`${input} max-w-60`}
              aria-label="Type"
              value={filters.type}
              onChange={(e) => filter({ type: e.target.value })}
            >
              <option value="">All types</option>
              {Object.entries(typeLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <input
              className={`${input} max-w-xs`}
              type="search"
              aria-label="Search by recipient"
              placeholder="Recipient name or email"
              maxLength={255}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className={button}>
              Search
            </button>
          </form>

          {loading ? (
            <p>Loading emails...</p>
          ) : emails.length === 0 ? (
            <p>No emails to show.</p>
          ) : (
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {emails.map((email) => (
                <li key={email.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 break-words">
                      <p className="font-medium text-black dark:text-white">
                        {email.recipient_name
                          ? `${email.recipient_name} (${email.recipient_email})`
                          : email.recipient_email}
                      </p>
                      <p className="text-sm">
                        {typeLabel[email.type]}: {email.subject}
                      </p>
                      {email.project && (
                        <p className="text-sm">Project: {email.project}</p>
                      )}
                      <p className="text-sm">
                        Status:{" "}
                        <span className="font-medium text-black dark:text-white">
                          {statusLabel[email.status]}
                        </span>
                        . Tries: {email.attempts}.
                      </p>
                      {email.last_error && (
                        <p className="text-sm">Reason: {email.last_error}</p>
                      )}
                      {email.status === "bounced" && !email.replaced && (
                        <p className="text-sm">
                          This email was rejected. Correct the address before you
                          retry.
                        </p>
                      )}
                      <p className="text-sm">
                        {times(email)
                          .filter(([, value]) => value)
                          .map(([label, value]) => `${label} ${when(value!)}`)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="flex gap-4">
                      {email.can_retry && (
                        <button
                          type="button"
                          className={linkButton}
                          disabled={busy !== null}
                          aria-label={`Retry ${typeLabel[email.type]} to ${email.recipient_email}`}
                          onClick={() => act(email, "retry")}
                        >
                          {busy?.id === email.id && busy.action === "retry"
                            ? "Retrying..."
                            : "Retry"}
                        </button>
                      )}
                      {email.can_dismiss && (
                        <button
                          type="button"
                          className={linkButton}
                          disabled={busy !== null}
                          aria-label={`Dismiss ${typeLabel[email.type]} to ${email.recipient_email}`}
                          onClick={() => act(email, "dismiss")}
                        >
                          {busy?.id === email.id && busy.action === "dismiss"
                            ? "Dismissing..."
                            : "Dismiss"}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {lastPage > 1 && (
            <div className="mt-4 flex items-center gap-4">
              <button
                type="button"
                className={linkButton}
                disabled={loading || page <= 1}
                onClick={() => goTo(page - 1)}
              >
                Previous
              </button>
              <span className="text-sm">
                Page {page} of {lastPage}
              </span>
              <button
                type="button"
                className={linkButton}
                disabled={loading || page >= lastPage}
                onClick={() => goTo(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmailLog;
