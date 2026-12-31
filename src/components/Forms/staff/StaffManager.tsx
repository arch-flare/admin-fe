"use client";

import { useCallback, useEffect, useState } from "react";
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

interface Admin {
  id: number;
  name: string;
  email: string;
}

const emptyForm = { name: "", email: "", current_password: "" };

const currentUserId = (): number | null => {
  try {
    return JSON.parse(localStorage.getItem("user_data") || "null")?.id ?? null;
  } catch {
    return null;
  }
};

const StaffManager = () => {
  const [staff, setStaff] = useState<Admin[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [removing, setRemoving] = useState<Admin | null>(null);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [myId, setMyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const response: any = await get("/staff");
      setStaff(response.staff);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load staff."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMyId(currentUserId());
    load();
  }, [load]);

  const run = async (action: () => Promise<any>, after: (r: any) => void) => {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      after(await action());
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () => post("/staff", form),
      (response) => {
        setForm(emptyForm);
        setNotice(
          response.email_queued
            ? "Admin added. A link to set their password is queued and should arrive within about a minute. If it expires, they can use “Forgot password” on the sign in page."
            : "Admin added, but an email could not be queued. Ask them to use “Forgot password” on the sign in page.",
        );
      },
    );
  };

  const confirmRemoval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!removing) return;

    run(
      () =>
        post(`/staff/${removing.id}/remove`, { current_password: password }),
      (response) => {
        setRemoving(null);
        setPassword("");
        setNotice(
          response.email_queued
            ? "Admin access removed."
            : "Admin access removed, but the email to staff could not be queued.",
        );
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}
      {notice && <div className={noticeBox}>{notice}</div>}

      <div className={card}>
        <h3 className={cardHeader}>Admins</h3>
        <div className="p-6.5">
          {loading ? (
            <p>Loading staff...</p>
          ) : staff.length === 0 ? (
            <p>No admins to show.</p>
          ) : (
            <ul className="divide-y divide-stroke dark:divide-strokedark">
              {staff.map((admin) => (
                <li key={admin.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-black dark:text-white">
                        {admin.name}
                      </p>
                      <p className="text-sm">{admin.email}</p>
                    </div>
                    {admin.id === myId ? (
                      <span className="text-sm">You</span>
                    ) : (
                      <button
                        type="button"
                        className={linkButton}
                        onClick={() => {
                          setRemoving(admin);
                          setPassword("");
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {removing?.id === admin.id && (
                    <form
                      onSubmit={confirmRemoval}
                      className="mt-3 flex flex-wrap items-center gap-3"
                    >
                      <input
                        className={`${input} max-w-xs`}
                        type="password"
                        autoComplete="current-password"
                        placeholder="Your password"
                        aria-label="Your password"
                        required
                        autoFocus
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button type="submit" className={button} disabled={busy}>
                        Remove {admin.name}
                      </button>
                      <button
                        type="button"
                        className={linkButton}
                        onClick={() => setRemoving(null)}
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className={card}>
        <h3 className={cardHeader}>Add an admin</h3>
        <form onSubmit={add} className="flex flex-col gap-3 p-6.5">
          <p className="text-sm">
            Admins can see and change everything, including other admins.
          </p>
          <input
            className={input}
            placeholder="Name"
            aria-label="Name"
            required
            maxLength={255}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            className={input}
            type="email"
            placeholder="Email"
            aria-label="Email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            className={input}
            type="password"
            autoComplete="current-password"
            placeholder="Your password, to confirm"
            aria-label="Your password"
            required
            value={form.current_password}
            onChange={(e) =>
              setForm({ ...form, current_password: e.target.value })
            }
          />
          <button type="submit" className={`${button} self-start`} disabled={busy}>
            {busy ? "Saving..." : "Add admin"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default StaffManager;
