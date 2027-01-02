"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { get, getErrorMessage, put } from "@/utils/api";
import { card, cardHeader, errorBox, input, linkButton, noticeBox } from "../project/ui";

interface Waiting {
  id: number;
  name: string;
  disabled: boolean;
  main_client: boolean;
  waiting: number;
}

interface Admin {
  id: number;
  name: string;
  email: string;
  checker: boolean;
  me: boolean;
}

const IdentityChecks = () => {
  const [clients, setClients] = useState<Waiting[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [admins, setAdmins] = useState<Admin[] | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response: any = await get("/identity", { page });
      setClients(response.clients.data);
      setPages(response.clients.last_page);
      setAdmins(response.is_checker ? ((await get("/identity/checkers")) as any).admins : null);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load identity checks."));
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const change = async (admin: Admin) => {
    setError(null);
    setNotice(null);

    if (!password) {
      setError("Type your password first.");
      return;
    }

    setBusy(true);

    try {
      const response: any = await put("/identity/checkers", { user_id: admin.id, checker: !admin.checker, password });
      setNotice(response.message);
      setPassword("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save this."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ph-no-capture flex flex-col gap-10">
      {error && <div className={errorBox} role="alert">{error}</div>}
      {notice && <div className={noticeBox} role="status">{notice}</div>}

      <div className={card}>
        <h2 className={cardHeader}>Waiting for a check</h2>
        <div className="p-6.5">
          {clients === null ? (
            <p>Loading...</p>
          ) : clients.length === 0 ? (
            <p>Nothing is waiting.</p>
          ) : (
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {clients.map((client) => (
                <li key={client.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <Link href={`/clients/${client.id}?section=identity`} className="font-medium text-primary hover:underline">
                    {client.name}
                  </Link>
                  <span className="text-sm">
                    {client.waiting} waiting
                    {client.disabled && ", account disabled"}
                    {!client.main_client && ", no longer a main client"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <p className="mt-4 flex gap-4">
              <button type="button" className={linkButton} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="text-sm">Page {page} of {pages}</span>
              <button type="button" className={linkButton} disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button>
            </p>
          )}
        </div>
      </div>

      {admins && (
        <div className={card}>
          <h2 className={cardHeader}>Who can open identity papers</h2>
          <div className="flex flex-col gap-4 p-6.5">
            <div>
              <label htmlFor="checker-password" className="mb-1 block text-sm font-medium text-black dark:text-white">
                Your password (needed to add or remove a checker)
              </label>
              <input id="checker-password" type="password" className={input} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {admins.map((admin) => (
                <li key={admin.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-black dark:text-white">{admin.name}{admin.me && " (you)"}</p>
                    <p className="break-all text-sm">{admin.email}{admin.checker && " · Checker"}</p>
                  </div>
                  <button type="button" className={linkButton} disabled={busy} onClick={() => change(admin)}>
                    {admin.checker ? "Remove checker" : "Make checker"}
                    <span className="sr-only">: {admin.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default IdentityChecks;
