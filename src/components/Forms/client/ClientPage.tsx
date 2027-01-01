"use client";

import { useChat } from "@/contexts/ChatContext";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { get, getErrorMessage, post, put, remove } from "@/utils/api";
import { button, card, cardHeader, errorBox, input, linkButton, noticeBox } from "../project/ui";
import { accountLabel, Client } from "./shared";
import IdentityPanel, { identityActions } from "./IdentityPanel";
import WorkList from "./WorkList";

interface ClientProject {
  id: number;
  member_id: number;
  title: string;
  status: string;
  kind: "primary" | "viewer";
  email_status: string | null;
}

interface Detail extends Client {
  staff_notes: string | null;
  has_identity_papers: boolean;
  projects: ClientProject[];
  history: { id: number; action: string; actor: string | null; created_at: string }[];
}

const emailLabel: Record<string, string> = {
  queued: "Email waiting to be sent",
  sent: "Email sent",
  delivered: "Email delivered",
  bounced: "Email bounced. Check the address.",
  failed: "Email failed to send",
  cancelled: "Email cancelled",
};

const actionLabel: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.login_failed": "Failed sign in",
  "auth.password_reset": "Password reset",
  "auth.password_changed": "Password changed",
  "invitation.sent": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "privacy.accepted": "Privacy notice accepted",
  "client.notified": "Client notified",
  "client.updated": "Details changed",
  "account.disabled": "Account disabled",
  "account.enabled": "Account enabled",
  "member.added": "Added to a project",
  "member.ended": "Removed from a project",
  "member.kind_changed": "Role on a project changed",
  "attachment.uploaded": "Uploaded a file",
  "attachment.downloaded": "Downloaded a file",
  ...identityActions,
};

const formOf = (client: Detail) => ({
  name: client.name,
  email: client.email,
  phone: client.phone ?? "",
  company: client.company ?? "",
  staff_notes: client.staff_notes ?? "",
});

const ClientPage = () => {
  const chat = useChat();
  const unreadFor = (id: number) => chat.projects.find((p) => p.id === id)?.unread ?? 0;
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<Detail | null>(null);
  const [form, setForm] = useState<ReturnType<typeof formOf> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [password, setPassword] = useState("");

  // Unsaved typing is kept when only the rest of the page is reloaded.
  const load = useCallback(
    async (resetForm = false) => {
      try {
        const response: any = await get(`/clients/${id}`);
        setClient(response.client);
        setForm((current) => (resetForm || !current ? formOf(response.client) : current));
      } catch (err) {
        setError(getErrorMessage(err, "Could not load this client."));
      }
    },
    [id],
  );

  useEffect(() => {
    load(true);
  }, [load]);

  // A link from an email or the checks list lands on the identity section.
  const loaded = client !== null;
  useEffect(() => {
    if (loaded && new URLSearchParams(window.location.search).get("section") === "identity") {
      document.getElementById("identity")?.scrollIntoView();
    }
  }, [loaded]);

  const run = async (action: () => Promise<any>, resetForm = false) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await action();
      setNotice(response.message);
      await load(resetForm);
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  if (!client || !form) {
    return error ? (
      <div className={errorBox} role="alert">
        {error}
      </div>
    ) : (
      <p>Loading client...</p>
    );
  }

  const save = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      form.email.trim().toLowerCase() !== client.email &&
      !window.confirm("Change the sign in email? The client is signed out, and any invitation waiting for them stops working.")
    ) {
      return;
    }

    run(() => put(`/clients/${client.id}`, { ...form, current_password: password }), true);
    setPassword("");
  };

  const toggle = () => {
    const action = client.disabled_at ? "enable" : "disable";

    if (action === "disable" && !window.confirm(`Disable ${client.name}'s account? They are signed out of every project.`)) {
      return;
    }

    run(() => post(`/clients/${client.id}/${action}`));
  };

  const leave = (project: ClientProject) => {
    if (window.confirm(`Remove ${client.name} from ${project.title}?`)) {
      run(() => remove(`/projects/${project.id}/members/${project.member_id}`));
    }
  };

  const field = (name: keyof NonNullable<typeof form>) => ({
    id: name,
    className: input,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [name]: e.target.value }),
  });

  const label = "mb-1 block text-sm font-medium text-black dark:text-white";

  return (
    <div className="flex flex-col gap-10">
      <Link href="/clients" className={linkButton}>
        All clients
      </Link>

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

      <div className={card}>
        <h2 className={cardHeader}>{client.name}</h2>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6.5 pt-6.5">
          <p>{accountLabel(client)}</p>
          <button type="button" className={linkButton} disabled={busy} onClick={toggle}>
            {client.disabled_at ? "Enable account" : "Disable account"}
          </button>
        </div>
        <form onSubmit={save} className="grid gap-4 p-6.5 md:grid-cols-2">
          <div>
            <label htmlFor="name" className={label}>Name</label>
            <input {...field("name")} required maxLength={255} />
          </div>
          <div>
            <label htmlFor="email" className={label}>Sign in email</label>
            <input {...field("email")} type="email" required />
          </div>
          {client.has_identity_papers && form.email.trim().toLowerCase() !== client.email && (
            <div className="md:col-span-2">
              <label htmlFor="current_password" className={label}>Your password (this client has identity papers)</label>
              <input id="current_password" type="password" autoComplete="current-password" required className={input} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          <div>
            <label htmlFor="phone" className={label}>Phone</label>
            <input {...field("phone")} maxLength={30} />
          </div>
          <div>
            <label htmlFor="company" className={label}>Company</label>
            <input {...field("company")} maxLength={255} />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="staff_notes" className={label}>Private staff notes (the client never sees these)</label>
            <textarea {...field("staff_notes")} rows={4} maxLength={5000} />
          </div>
          <button type="submit" className={`${button} md:justify-self-start`} disabled={busy}>
            Save
          </button>
        </form>
      </div>

      <div className={card}>
        <h2 className={cardHeader}>Projects</h2>
        <div className="p-6.5">
          {client.projects.length === 0 && (
            <p>On no project. Add them from a project&apos;s &quot;Clients on this project&quot; card.</p>
          )}
          <ul className="divide-y divide-stroke dark:divide-strokedark">
            {client.projects.map((project) => (
              <li key={project.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link href={`/clients/${client.id}/projects/${project.id}`} className="font-medium text-primary hover:underline">
                      {project.title}
                    </Link>
                    {unreadFor(project.id) > 0 && (
                      <Link href={`/clients/${client.id}/projects/${project.id}?view=chat`} className="ml-2 text-sm font-medium text-danger hover:underline">
                        {unreadFor(project.id)} new in chat
                      </Link>
                    )}
                    <p className="text-sm">
                      {project.kind === "primary" ? "Main client" : "Viewer"}, project {project.status.replace("_", " ")}
                    </p>
                    {project.email_status && <p className="text-sm">{emailLabel[project.email_status]}</p>}
                  </div>
                  <div className="flex flex-wrap gap-4">
                    {!client.disabled_at && (
                      <button
                        type="button"
                        className={linkButton}
                        disabled={busy}
                        onClick={() => run(() => post(`/projects/${project.id}/members/${project.member_id}/invite`))}
                      >
                        {client.account_status === "active" ? "Notify" : "Send invitation"}
                      </button>
                    )}
                    <Link href={`/clients/${client.id}/projects/${project.id}`} className={linkButton}>
                      Open project
                    </Link>
                    <button
                      type="button"
                      className="text-sm font-medium text-danger hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => leave(project)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div id="identity" className="scroll-mt-24">
        <IdentityPanel clientId={client.id} />
      </div>

      <WorkList />

      <div className={card}>
        <h2 className={cardHeader}>Recent activity</h2>
        <div className="p-6.5">
          {client.history.length === 0 ? (
            <p>Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-stroke text-sm dark:divide-strokedark">
              {client.history.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="text-black dark:text-white">{actionLabel[row.action] ?? row.action}</span>
                  <span>
                    {row.actor ?? "System"} · {new Date(row.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientPage;
