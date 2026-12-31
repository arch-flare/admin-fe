"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { get, getErrorMessage, post } from "@/utils/api";
import { button, card, cardHeader, errorBox, input, linkButton } from "../project/ui";
import { accountLabel, Client } from "./shared";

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

  return (
    <div className="flex flex-col gap-10">
      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}

      <div className={card}>
        <h2 className={cardHeader}>All clients</h2>
        <div className="flex flex-col gap-4 p-6.5">
          <form
            className="grid gap-3 md:grid-cols-[1fr_200px_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(query);
            }}
          >
            <input
              className={input}
              aria-label="Search clients"
              placeholder="Name, email, phone or company"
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
            <button type="submit" className={button}>
              Search
            </button>
          </form>

          {loading ? (
            <p>Loading clients...</p>
          ) : rows.length === 0 ? (
            <p>No clients found.</p>
          ) : (
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {rows.map((client) => (
                <li key={client.id} className="flex flex-wrap justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/clients/${client.id}`} className="font-medium text-primary hover:underline">
                      {client.name}
                    </Link>
                    <p className="break-words text-sm">
                      {[client.email, client.phone, client.company].filter(Boolean).join(" · ")}
                    </p>
                    <p className="flex flex-wrap gap-x-4 text-sm">
                      {client.projects.length === 0 && "On no project"}
                      {client.projects.map((p) => (
                        <Link key={p.id} href={`/clients/${client.id}/projects/${p.id}`} className={linkButton}>
                          {p.title} ({p.kind})
                        </Link>
                      ))}
                    </p>
                  </div>
                  <p className="text-sm">{accountLabel(client)}</p>
                </li>
              ))}
            </ul>
          )}

          {lastPage > 1 && (
            <div className="flex items-center gap-4">
              <button type="button" className={linkButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span className="text-sm">
                Page {page} of {lastPage}
              </span>
              <button type="button" className={linkButton} disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={card}>
        <h2 className={cardHeader}>Add a client</h2>
        <form onSubmit={add} className="grid gap-3 p-6.5 md:grid-cols-2">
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
          <p className="text-sm md:col-span-2">
            Adding a client sends nothing. Send the invitation from their page.
          </p>
          <button type="submit" className={`${button} md:col-span-2 md:justify-self-start`} disabled={busy}>
            {busy ? "Saving..." : "Add client"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ClientList;
