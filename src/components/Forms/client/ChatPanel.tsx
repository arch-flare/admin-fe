"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@/contexts/ChatContext";
import { download, get, getErrorMessage, post, put, remove } from "@/utils/api";
import { button, errorBox, input, linkButton, noticeBox } from "../project/ui";

interface ChatFile {
  id: number;
  name: string;
  size: string;
}

interface Message {
  id: number;
  author: string;
  from_client: boolean;
  mine: boolean;
  body: string | null;
  removed: boolean;
  created_at: string;
  file: ChatFile | null;
  file_removed: boolean;
}

interface Scheduled {
  id: number;
  author: string;
  mine: boolean;
  body: string | null;
  send_at: string;
  failed_reason: string | null;
  file: ChatFile | null;
}

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.heic,.heif,.doc,.docx,.xls,.xlsx,.dwg,.dxf";

const when = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

// Plain text, with http and https addresses made into links.
const linked = (text: string) =>
  text.split(/(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">
        {part}
      </a>
    ) : (
      part
    ),
  );

/** One project's chat on the staff side (spec 0010). */
export default function ChatPanel({ projectId }: { projectId: number }) {
  const chat = useChat();
  const base = `/projects/${projectId}/chat`;

  const [messages, setMessages] = useState<Message[] | null>(null);
  const [older, setOlder] = useState(false);
  const [scheduled, setScheduled] = useState<Scheduled[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [later, setLater] = useState(false);
  const [sendAt, setSendAt] = useState("");
  const [editing, setEditing] = useState<{ id: number; body: string; send_at: string } | null>(null);

  const list = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  // One key for each message, kept until it is accepted, so a retry is not a copy.
  const key = useRef("");
  const first = useRef<number | null>(null);
  const marked = useRef(0);
  const follow = useRef(true);
  const refused = useRef(false);

  const load = useCallback(async () => {
    if (refused.current) return;

    try {
      const res: any = await get(base, first.current ? { from: first.current } : {});
      const box = list.current;
      follow.current = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      setMessages(res.messages);
      first.current = res.messages[0]?.id ?? null;
      setOlder(res.older);

      const waiting: any = await get(`${base}/scheduled`);
      setScheduled(waiting.scheduled);
    } catch (e: any) {
      if ([401, 403, 404, 419].includes(e?.response?.status)) refused.current = true;
      setError(getErrorMessage(e, "Could not load the chat. Reload the page."));
    }
  }, [base]);

  useEffect(() => {
    if (chat.stopped) return;
    load();
    const timer = setInterval(load, (chat.connected ? 60 : 10) * 1000);
    return () => clearInterval(timer);
  }, [load, chat.connected, chat.stopped, chat.changes]);

  const newest = messages?.length ? messages[messages.length - 1].id : 0;
  const { refresh } = chat;

  useEffect(() => {
    if (follow.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  useEffect(() => {
    const mark = () => {
      if (document.visibilityState !== "visible" || newest <= marked.current) return;
      marked.current = newest;
      post(`${base}/read`, { last_id: newest })
        .then(refresh)
        .catch(() => {
          marked.current = 0;
        });
    };

    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [base, newest, refresh]);

  const loadOlder = async () => {
    if (!messages?.length) return;

    try {
      const res: any = await get(base, { before: messages[0].id });
      follow.current = false;
      setMessages([...res.messages, ...messages]);
      first.current = res.messages[0]?.id ?? first.current;
      setOlder(res.older);
    } catch (e) {
      setError(getErrorMessage(e, "Could not load older messages."));
    }
  };

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError("");

    try {
      await action();
      await load();
      refresh();
      return true;
    } catch (e) {
      setError(getErrorMessage(e, fallback));
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!body.trim() && !file) {
      setError("Write a message or choose a file.");
      return;
    }
    if (later && !sendAt) {
      setError("Pick when to send it.");
      return;
    }

    key.current ||= crypto.randomUUID();
    const data = new FormData();
    data.append("dedupe_key", key.current);
    if (body.trim()) data.append("body", body);
    if (file) data.append("file", file);
    if (later) data.append("send_at", sendAt);

    follow.current = true;
    if (await run(() => post(base, data), "Could not send the message.")) {
      key.current = "";
      setBody("");
      setFile(null);
      setLater(false);
      setSendAt("");
      if (picker.current) picker.current.value = "";
    }
  };

  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;

    const saved = await run(
      () => put(`${base}/scheduled/${editing.id}`, { body: editing.body, send_at: editing.send_at }),
      "Could not save the message.",
    );
    if (saved) setEditing(null);
  };

  const open = (attachment: ChatFile) =>
    download(`/projects/${projectId}/files/${attachment.id}/download`, attachment.name).catch((e) =>
      setError(getErrorMessage(e, "Could not download the file.")),
    );

  const fileLine = (attachment: ChatFile) => (
    <p className="mt-1">
      <button type="button" className={linkButton} onClick={() => open(attachment)}>
        {attachment.name}
      </button>{" "}
      <span className="text-sm">({attachment.size})</span>
    </p>
  );

  return (
    // ph-no-capture: analytics must never record what was said.
    <div className="ph-no-capture flex flex-col gap-4">
      <div className="flex justify-end">
        <button type="button" className={linkButton} aria-pressed={chat.muted} onClick={chat.toggleMute}>
          {chat.muted ? "Turn sound on" : "Mute sound"}
        </button>
      </div>

      {error && (
        <p className={errorBox} role="alert">
          {error}
        </p>
      )}

      <div ref={list} className="max-h-[55vh] overflow-y-auto" tabIndex={0} role="region" aria-label="Messages">
        {older && (
          <p className="pb-3 text-center">
            <button type="button" className={linkButton} onClick={loadOlder}>
              Show older messages
            </button>
          </p>
        )}
        {messages === null && !error && <p>Loading...</p>}
        {messages?.length === 0 && <p>No messages yet.</p>}
        <ul className="flex flex-col gap-3">
          {messages?.map((message) => (
            <li
              key={message.id}
              className={`max-w-[85%] break-words rounded border px-4 py-2.5 ${message.from_client ? "self-start border-stroke bg-whiten dark:border-strokedark dark:bg-meta-4" : "self-end border-primary"}`}
            >
              <p className="text-sm">
                {message.mine ? "You" : message.author}
                {message.from_client && " (client)"} · {when(message.created_at)}
              </p>
              {message.removed ? (
                <p className="italic">Message removed</p>
              ) : (
                <>
                  {message.body && <p className="whitespace-pre-wrap text-black dark:text-white">{linked(message.body)}</p>}
                  {message.file && fileLine(message.file)}
                  {message.file_removed && <p className="italic">File removed</p>}
                  <button
                    type="button"
                    className="text-sm font-medium text-danger hover:underline disabled:opacity-50"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Remove this message for everyone?")) {
                        run(() => remove(`${base}/${message.id}`), "Could not remove the message.");
                      }
                    }}
                  >
                    Remove
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={send} className="flex flex-col gap-3">
        <label htmlFor="chat-body" className="font-medium text-black dark:text-white">
          Your message
        </label>
        <textarea id="chat-body" rows={3} maxLength={4000} className={input} value={body} onChange={(e) => setBody(e.target.value)} />
        <label htmlFor="chat-file" className="text-sm">
          Attach a file (optional, up to 20 MB). The client sees it under Files too.
        </label>
        <input id="chat-file" ref={picker} type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <input type="checkbox" aria-label="Send later" checked={later} onChange={(e) => setLater(e.target.checked)} />
            Send later
          </label>
          {later && (
            <label className="flex items-center gap-2 text-sm">
              Nairobi time
              <input type="datetime-local" className={input} value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
            </label>
          )}
          <button type="submit" className={button} disabled={busy}>
            {later ? "Schedule" : "Send"}
          </button>
        </div>
      </form>

      {scheduled.length > 0 && (
        <section aria-labelledby="chat-scheduled">
          <h3 id="chat-scheduled" className="mb-2 font-medium text-black dark:text-white">
            Waiting to be sent
          </h3>
          <ul className="divide-y divide-stroke dark:divide-strokedark">
            {scheduled.map((row) => (
              <li key={row.id} className="py-3">
                <p className="text-sm">
                  {row.send_at.replace("T", " at ")} (Nairobi) · {row.mine ? "You" : row.author}
                </p>
                {row.failed_reason && (
                  <p className={noticeBox}>
                    Not sent. {row.failed_reason} {row.mine ? "Edit it and pick a new time." : ""}
                  </p>
                )}
                {editing?.id === row.id ? (
                  <form onSubmit={saveEdit} className="mt-2 flex flex-col gap-2">
                    <textarea
                      aria-label="Message"
                      rows={3}
                      maxLength={4000}
                      className={input}
                      value={editing.body}
                      onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                    />
                    <input
                      type="datetime-local"
                      aria-label="Send at, Nairobi time"
                      className={input}
                      required
                      value={editing.send_at}
                      onChange={(e) => setEditing({ ...editing, send_at: e.target.value })}
                    />
                    <div className="flex gap-4">
                      <button type="submit" className={button} disabled={busy}>
                        Save
                      </button>
                      <button type="button" className={linkButton} onClick={() => setEditing(null)}>
                        Keep as it was
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {row.body && <p className="whitespace-pre-wrap text-black dark:text-white">{row.body}</p>}
                    {row.file && fileLine(row.file)}
                    <div className="flex gap-4">
                      {row.mine && (
                        <button
                          type="button"
                          className={linkButton}
                          onClick={() => setEditing({ id: row.id, body: row.body ?? "", send_at: row.send_at })}
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        className="text-sm font-medium text-danger hover:underline disabled:opacity-50"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm("Cancel this message?")) {
                            run(() => remove(`${base}/scheduled/${row.id}`), "Could not cancel the message.");
                          }
                        }}
                      >
                        Cancel message
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
