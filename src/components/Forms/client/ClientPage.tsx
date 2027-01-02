"use client";

import { useChat } from "@/contexts/ChatContext";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { get, getErrorMessage, post, put, remove } from "@/utils/api";
import { errorBox, input, noticeBox } from "../project/ui";
import { AccountPill, Avatar, dangerButton, heading, keepInAddress, outlineButton, panel, Pill, primaryButton, Tabs, Trail } from "./chrome";
import { Client } from "./shared";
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
  "contract.signed": "Signed the contract",
  "contract.details_added": "Added contract details",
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

const TABS: [string, string][] = [
  ["overview", "Overview"],
  ["details", "Details"],
  ["identity", "Identity documents"],
  ["activity", "Activity"],
];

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

  // A link from an email or the checks list asks for the identity tab.
  const asked = useSearchParams().get("section");
  const [tab, setTab] = useState(TABS.some(([key]) => key === asked) ? (asked as string) : "overview");
  useEffect(() => {
    if (TABS.some(([key]) => key === asked)) setTab(asked as string);
  }, [asked]);

  const open = (next: string) => {
    keepInAddress({ section: next });
    setTab(next);
  };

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
  // Hidden, not removed, so an upload or half typed details survive a change of tab.
  const shown = (key: string) => (tab === key ? "" : "hidden");
  const when = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  // The same thing done again and again (mostly signing in) takes one line here.
  const recent: { id: number; action: string; actor: string | null; created_at: string; times: number }[] = [];
  client.history.forEach((row) => {
    const last = recent[recent.length - 1];
    if (last && last.action === row.action && last.actor === row.actor) last.times += 1;
    else recent.push({ ...row, times: 1 });
  });

  return (
    <div className="flex flex-col gap-6">
      <Trail crumbs={[{ label: "Clients", href: "/clients" }, { label: client.name }]} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={client.name} large />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className={`text-title-md2 ${heading}`}>{client.name}</h1>
              <AccountPill client={client} />
            </div>
            <p className="break-words text-sm">{[client.email, client.phone, client.company].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <button type="button" className={client.disabled_at ? outlineButton : dangerButton} disabled={busy} onClick={toggle}>
          {client.disabled_at ? "Enable account" : "Disable account"}
        </button>
      </div>

      <Tabs label="Client sections" tabs={TABS} open={tab} onOpen={open} />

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

      <div className={shown("overview")}>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-3">
              <h2 className={heading}>Projects</h2>
              {client.projects.length === 0 && (
                <p className={`${panel} p-6`}>On no project. Add them from a project&apos;s &quot;Clients on this project&quot; card.</p>
              )}
              {client.projects.map((project) => (
                <article key={project.id} className={`${panel} flex flex-col gap-4 p-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/clients/${client.id}/projects/${project.id}`} className={`text-lg ${heading} hover:text-primary`}>
                        {project.title}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-2">
                        <Pill tone="blue">{project.kind === "primary" ? "Main client" : "Viewer"}</Pill>
                        <Pill tone={project.status === "completed" ? "green" : project.status === "in_progress" ? "amber" : "grey"}>
                          Project {project.status.replace("_", " ")}
                        </Pill>
                      </div>
                      {project.email_status && <p className="mt-2 text-sm">{emailLabel[project.email_status]}</p>}
                    </div>
                    <Link href={`/clients/${client.id}/projects/${project.id}`} className={primaryButton}>
                      Open project
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-stroke pt-4 dark:border-strokedark">
                    <Link href={`/clients/${client.id}/projects/${project.id}?view=chat`} className={outlineButton}>
                      Chat
                      {unreadFor(project.id) > 0 && <Pill tone="red">{unreadFor(project.id)} new</Pill>}
                    </Link>
                    {!client.disabled_at && (
                      <button
                        type="button"
                        className={outlineButton}
                        disabled={busy}
                        onClick={() => run(() => post(`/projects/${project.id}/members/${project.member_id}/invite`))}
                      >
                        {client.account_status === "active" ? "Notify" : "Send invitation"}
                      </button>
                    )}
                    <button type="button" className={`${dangerButton} ml-auto`} disabled={busy} onClick={() => leave(project)}>
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </div>

          <div className="flex flex-col gap-6">
            <section className={`${panel} p-5`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className={heading}>Staff notes</h2>
                <button type="button" className={outlineButton} onClick={() => open("details")}>
                  Edit
                </button>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm">{client.staff_notes || "No notes yet."}</p>
            </section>

            <section className={`${panel} p-5`}>
              <h2 className={`mb-3 ${heading}`}>Recent activity</h2>
              {recent.length === 0 && <p className="text-sm">Nothing yet.</p>}
              <ul className="flex flex-col gap-3 text-sm">
                {recent.slice(0, 5).map((row) => (
                  <li key={row.id} className="border-l-2 border-stroke pl-3 dark:border-strokedark">
                    <p className="text-black dark:text-white">
                      {actionLabel[row.action] ?? row.action}
                      {row.times > 1 && ` (${row.times} times)`}
                    </p>
                    <p className="text-xs">
                      {row.actor ?? "System"} · {when(row.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
              {client.history.length > 0 && (
                <button type="button" className={`${outlineButton} mt-4 w-full`} onClick={() => open("activity")}>
                  See all activity
                </button>
              )}
            </section>
          </div>

          <div className="lg:col-span-2">
            <WorkList />
          </div>
        </div>
      </div>

      <div className={shown("details")}>
        <div className={panel}>
          <form onSubmit={save} className="grid gap-4 p-6 md:grid-cols-2">
            <h2 className={`md:col-span-2 ${heading}`}>Client details</h2>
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
              <textarea {...field("staff_notes")} rows={5} maxLength={5000} />
            </div>
            <button type="submit" className={`${primaryButton} md:justify-self-start`} disabled={busy}>
              Save changes
            </button>
          </form>
        </div>
      </div>

      <div className={shown("identity")}>
        <IdentityPanel clientId={client.id} />
      </div>

      <div className={shown("activity")}>
        <div className={`${panel} p-6`}>
          <h2 className={`mb-3 ${heading}`}>All activity</h2>
          {client.history.length === 0 ? (
            <p>Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-stroke text-sm dark:divide-strokedark">
              {client.history.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <span className="text-black dark:text-white">{actionLabel[row.action] ?? row.action}</span>
                  <span>
                    {row.actor ?? "System"} · {when(row.created_at)}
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
