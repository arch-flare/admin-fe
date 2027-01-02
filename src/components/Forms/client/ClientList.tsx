"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { get, getErrorMessage, post } from "@/utils/api";
import { errorBox, input } from "../project/ui";
import { AccountPill, Avatar, heading, outlineButton, panel, primaryButton, Trail } from "./chrome";
import { Client } from "./shared";

interface Row extends Client {
  projects: { id: number; title: string; kind: "primary" | "viewer" }[];
}

const emptyForm = { name: "", email: "", phone: "", company: "", project_id: "", kind: "primary" };

const ClientList = () => {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [projects, setProjects] = useState<{ id: number; title: string }[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A slow earlier answer must not replace a newer one.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    setError(null);

    try {
      const response: any = await get("/clients", { page, search, status });
      if (request !== latest.current) return;
      setRows(response.clients.data);
      setLastPage(response.clients.last_page);
    } catch (err) {
      if (request === latest.current) setError(getErrorMessage(err, "Could not load the clients."));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    get("/projects")
      .then((response: any) => setProjects(response.projects))
      .catch(() => setError("Could not load the projects."));
  }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response: any = await post("/clients", form);
      router.push(`/clients/${response.client.id}`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not add the client."));
      setBusy(false);
    }
  };

  const field = (name: keyof typeof emptyForm) => ({
    className: input,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [name]: e.target.value }),
  });

  const columns = "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1.4fr)] md:items-center md:gap-4";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Trail crumbs={[{ label: "Dashboard", href: "/" }, { label: "Clients" }]} />
          <h1 className={`text-title-md2 ${heading}`}>Clients</h1>
        </div>
        <button type="button" className={primaryButton} aria-expanded={adding} onClick={() => setAdding(!adding)}>
          {adding ? "Close" : "+ Add client"}
        </button>
      </div>

      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}

      {/* Hidden, not removed, so a half filled form survives closing it. */}
      <div className={adding ? panel : "hidden"}>
        <form onSubmit={add} className="grid gap-4 p-6 md:grid-cols-2">
          <div className="md:col-span-2">
            <h2 className={heading}>Add a client</h2>
            <p className="text-sm">Adding a client sends nothing. Send the invitation from their page.</p>
          </div>
          <input {...field("name")} aria-label="Client name" placeholder="Client name" required maxLength={255} />
          <input {...field("email")} type="email" aria-label="Client email" placeholder="Client email" required />
          <input {...field("phone")} aria-label="Phone" placeholder="Phone (optional)" maxLength={30} />
          <input {...field("company")} aria-label="Company" placeholder="Company (optional)" maxLength={255} />
          <select {...field("project_id")} aria-label="Project" required>
            <option value="">Choose a project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
          <select {...field("kind")} aria-label="Client type">
            <option value="primary">Primary</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" className={`${primaryButton} md:justify-self-start`} disabled={busy}>
            {busy ? "Saving..." : "Add client"}
          </button>
        </form>
      </div>

      <div className={panel}>
        <form
          className="grid gap-3 border-b border-stroke p-4 dark:border-strokedark md:grid-cols-[1fr_200px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(query);
          }}
        >
          <input
            className={input}
            aria-label="Search clients"
            placeholder="Search by name, email, phone or company"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={input}
            aria-label="Account status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">All accounts</option>
            <option value="active">Active</option>
            <option value="waiting">Not yet signed up</option>
            <option value="disabled">Disabled</option>
          </select>
          <button type="submit" className={primaryButton}>
            Search
          </button>
        </form>

        {loading ? (
          <p className="p-6">Loading clients...</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center">No clients found.</p>
        ) : (
          <>
            <div aria-hidden="true" className={`hidden border-b border-stroke bg-gray-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide dark:border-strokedark dark:bg-meta-4 ${columns}`}>
              <span>Client</span>
              <span>Contact</span>
              <span>Projects</span>
              <span>Account</span>
            </div>
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {rows.map((client) => (
                // The name link is stretched over the row, so the whole row opens the client.
                <li key={client.id} className={`relative flex flex-col gap-2 px-5 py-3 hover:bg-gray-2 dark:hover:bg-meta-4 ${columns}`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={client.name} />
                    <div className="min-w-0">
                      <Link href={`/clients/${client.id}`} className={`${heading} after:absolute after:inset-0 hover:text-primary`}>
                        {client.name}
                      </Link>
                      <p className="truncate text-sm" title={client.email}>{client.email}</p>
                    </div>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="truncate">{client.phone}</p>
                    <p className="truncate" title={client.company ?? undefined}>{client.company}</p>
                  </div>
                  <div className="flex min-w-0 flex-wrap gap-1.5 text-sm">
                    {client.projects.length === 0 && <span>On no project</span>}
                    {client.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/clients/${client.id}/projects/${p.id}`}
                        className="relative max-w-full truncate rounded border border-stroke bg-white px-2 py-0.5 text-black hover:border-primary hover:text-primary dark:border-strokedark dark:bg-boxdark dark:text-white"
                      >
                        {p.title}
                        {p.kind === "viewer" && <span className="text-body"> · viewer</span>}
                      </Link>
                    ))}
                  </div>
                  <div>
                    <AccountPill client={client} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {lastPage > 1 && (
          <div className="flex items-center justify-end gap-4 border-t border-stroke p-4 dark:border-strokedark">
            <span className="mr-auto text-sm">
              Page {page} of {lastPage}
            </span>
            <button type="button" className={outlineButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <button type="button" className={outlineButton} disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientList;
