"use client";

import { useCallback, useEffect, useState } from "react";
import { get, getErrorMessage, patch, post, remove } from "@/utils/api";
import {
  button,
  card,
  cardHeader,
  errorBox,
  input,
  linkButton,
  noticeBox,
} from "./ui";

type Kind = "primary" | "viewer";

interface Member {
  id: number;
  user_id: number;
  name: string;
  email: string;
  kind: Kind;
  added_at: string;
  added_by: string | null;
  ended_at: string | null;
  ended_by: string | null;
  disabled_at: string | null;
  account_status: "not_invited" | "invited" | "expired" | "active";
  invited_at: string | null;
  invite_expires_at: string | null;
  last_sign_in_at: string | null;
  email_status:
    | "queued"
    | "sent"
    | "delivered"
    | "bounced"
    | "failed"
    | "cancelled"
    | null;
}

// Words, not colour alone, say what happened to the newest email.
const emailLabel = {
  queued: "Email waiting to be sent",
  sent: "Email sent",
  delivered: "Email delivered",
  bounced: "Email bounced. Check the address.",
  failed: "Email failed to send",
  cancelled: "Email cancelled",
};

const date = (value: string) => new Date(value).toLocaleDateString();

const accountLabel = (member: Member) => {
  switch (member.account_status) {
    case "active":
      return member.last_sign_in_at
        ? `Active, last signed in ${new Date(member.last_sign_in_at).toLocaleString()}`
        : "Active";
    case "invited":
      return `Invited ${date(member.invited_at as string)}`;
    case "expired":
      return `Invitation expired ${date(member.invite_expires_at as string)}`;
    default:
      return "Not invited";
  }
};

const emptyForm ={ name: "", email: "", kind: "primary" as Kind };

const MembersPanel = ({
  projectId,
  onChange,
}: {
  projectId: number;
  onChange: () => void;
}) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [hasPrimary, setHasPrimary] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response: any = await get(`/projects/${projectId}/members`);
      setMembers(response.members);
      setHasPrimary(response.has_primary);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load the clients."));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  // Every change goes through here, then the list and history are reloaded.
  const run = async (action: () => Promise<any>, after?: (r: any) => void) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await action();
      after?.(response);
      await load();
      onChange();
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () => post(`/projects/${projectId}/members`, form),
      (response) => {
        setForm(emptyForm);
        setNotice(response.message);
      },
    );
  };

  const end = (member: Member) => {
    if (window.confirm(`Remove ${member.name} from this project?`)) {
      run(() => remove(`/projects/${projectId}/members/${member.id}`));
    }
  };

  const toggleAccount = (member: Member) => {
    const action = member.disabled_at ? "enable" : "disable";

    if (
      action === "disable" &&
      !window.confirm(
        `Disable ${member.name}'s account? They are signed out and cannot sign in to any project.`,
      )
    ) {
      return;
    }

    run(() => post(`/clients/${member.user_id}/${action}`));
  };

  // Sends an invitation, or a notice once the client is active.
  const send = async (member: Member) => {
    setSendingId(member.id);
    await run(
      () => post(`/projects/${projectId}/members/${member.id}/invite`),
      (response) => setNotice(response.message),
    );
    setSendingId(null);
  };

  const active = members.filter((member) => !member.ended_at);
  const ended = members.filter((member) => member.ended_at);

  return (
    <div className={card}>
      <h3 className={cardHeader}>Clients on this project</h3>
      <div className="flex flex-col gap-4 p-6.5">
        {error && (
          <div className={errorBox} role="alert">
            {error}
          </div>
        )}
        {notice && <div className={noticeBox} role="status">{notice}</div>}

        {loading ? (
          <p>Loading clients...</p>
        ) : (
          <>
            {!hasPrimary && (
              <div className={noticeBox}>
                This project has no primary client, so nobody can approve or sign
                for it.
              </div>
            )}

            {active.length === 0 && <p>No clients yet.</p>}

            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {active.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-medium text-black dark:text-white">
                      {member.name}
                      <span className="ml-2 text-xs uppercase text-primary">
                        {member.kind}
                      </span>
                      {member.disabled_at && (
                        <span className="ml-2 text-xs uppercase text-danger">
                          disabled
                        </span>
                      )}
                    </p>
                    <p className="text-sm">
                      {member.email} · added {date(member.added_at)}
                      {member.added_by && ` by ${member.added_by}`}
                    </p>
                    <p className="text-sm">{accountLabel(member)}</p>
                    {member.email_status && (
                      <p className="text-sm">{emailLabel[member.email_status]}</p>
                    )}
                  </div>
                  <div className="flex gap-4">
                    {!member.disabled_at && (
                      <button
                        type="button"
                        className={linkButton}
                        disabled={busy}
                        onClick={() => send(member)}
                      >
                        {sendingId === member.id
                          ? "Sending..."
                          : member.account_status === "active"
                            ? "Notify"
                            : "Send invitation"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={linkButton}
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          patch(`/projects/${projectId}/members/${member.id}`, {
                            kind:
                              member.kind === "primary" ? "viewer" : "primary",
                          }),
                        )
                      }
                    >
                      {member.kind === "primary"
                        ? "Make viewer"
                        : "Make primary"}
                    </button>
                    <button
                      type="button"
                      className={linkButton}
                      disabled={busy}
                      onClick={() => toggleAccount(member)}
                    >
                      {member.disabled_at
                        ? "Enable account"
                        : "Disable account"}
                    </button>
                    <button
                      type="button"
                      className="text-sm font-medium text-danger hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => end(member)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {ended.length > 0 && (
              <details>
                <summary className="cursor-pointer text-sm">
                  Removed ({ended.length})
                </summary>
                <ul className="mt-2 text-sm">
                  {ended.map((member) => (
                    <li key={member.id} className="py-1">
                      {member.name} ({member.email}), removed{" "}
                      {date(member.ended_at as string)}
                      {member.ended_by && ` by ${member.ended_by}`}
                      {member.disabled_at && (
                        <>
                          <span className="ml-2 uppercase text-danger">
                            disabled
                          </span>
                          <button
                            type="button"
                            className={`${linkButton} ml-3`}
                            disabled={busy}
                            onClick={() => toggleAccount(member)}
                          >
                            Enable account
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}

        <form
          onSubmit={add}
          className="grid gap-3 md:grid-cols-[1fr_1fr_140px_auto]"
        >
          <input
            className={input}
            placeholder="Client name"
            aria-label="Client name"
            required
            maxLength={255}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className={input}
            type="email"
            placeholder="Client email"
            aria-label="Client email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <select
            className={input}
            aria-label="Client type"
            value={form.kind}
            onChange={(e) =>
              setForm({ ...form, kind: e.target.value as Kind })
            }
          >
            <option value="primary">Primary</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" className={button} disabled={busy}>
            {busy ? "Saving..." : "Add client"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default MembersPanel;
