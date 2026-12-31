"use client";

import Cookies from "js-cookie";
import { usePathname } from "next/navigation";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { get, post } from "@/utils/api";

export interface UnreadProject {
  id: number;
  title: string;
  client_id: number | null;
  unread: number;
}

interface ChatState {
  total: number;
  projects: UnreadProject[];
  // Scheduled messages that could not be sent, by project.
  failed: Record<string, number>;
  // Goes up each time the server says something changed.
  changes: number;
  connected: boolean;
  stopped: boolean;
  muted: boolean;
  toggleMute: () => void;
  refresh: () => void;
}

const ChatContext = createContext<ChatState>({
  total: 0,
  projects: [],
  failed: {},
  changes: 0,
  connected: false,
  stopped: false,
  muted: false,
  toggleMute: () => {},
  refresh: () => {},
});

export const useChat = () => useContext(ChatContext);

const IDLE = 2 * 60 * 60 * 1000;

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // A private window: the sound may repeat.
  }
};

/**
 * Watches chat on every admin page (spec 0010): counts, the new message sound
 * and the Pusher signal. It stops after 2 idle hours or when refused.
 */
export function ChatProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);
  const [data, setData] = useState<{ total: number; projects: UnreadProject[]; failed: Record<string, number> }>({
    total: 0,
    projects: [],
    failed: {},
  });
  const [server, setServer] = useState<{ user: number; key: string; cluster: string } | null>(null);
  const [changes, setChanges] = useState(0);
  const [connected, setConnected] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [muted, setMuted] = useState(false);
  const lastInput = useRef(Date.now());
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    setSignedIn(!pathname.startsWith("/auth") && !!Cookies.get("auth_token"));
    setMuted(read("af-chat-muted") === "1");
  }, [pathname]);

  const beep = useCallback(() => {
    const context = audio.current;
    if (!context || read("af-chat-muted") === "1") return;

    [880, 1175].forEach((pitch, i) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const at = context.currentTime + i * 0.12;
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.12, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      tone.connect(volume);
      volume.connect(context.destination);
      tone.start(at);
      tone.stop(at + 0.2);
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!signedIn || stopped) return;
    if (Date.now() - lastInput.current > IDLE) {
      setStopped(true);
      return;
    }

    try {
      const res: any = await get("/chat/unread");
      setData({ total: res.total, projects: res.projects, failed: res.failed ?? {} });
      setServer((old) => {
        if (!res.pusher) return null;
        // The same object unless something changed, so the socket stays up.
        return old && old.key === res.pusher.key && old.user === res.user_id
          ? old
          : { user: res.user_id, ...res.pusher };
      });

      const key = `af-chat-newest-${res.user_id}`;
      const seen = read(key);

      if (seen === null || res.newest_id > Number(seen)) {
        // Saved before the sound, so another open tab stays quiet.
        write(key, String(res.newest_id));
        if (seen !== null) beep();
      }
    } catch (error: any) {
      // Refused: no more tries. Anything else passes.
      if ([401, 403, 404, 419].includes(error?.response?.status)) setStopped(true);
    }
  }, [signedIn, stopped, beep]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, (connected ? 60 : 30) * 1000);
    return () => clearInterval(timer);
  }, [refresh, connected]);

  useEffect(() => {
    if (!server || !signedIn || stopped) return;

    let pusher: any = null;
    let soon: ReturnType<typeof setTimeout>;
    let gone = false;

    import("pusher-js").then(({ default: Pusher }) => {
      if (gone) return;

      pusher = new Pusher(server.key, {
        cluster: server.cluster,
        // Sockets only, so no other script is loaded from Pusher.
        enabledTransports: ["ws", "wss"],
        channelAuthorization: {
          endpoint: "",
          transport: "ajax",
          customHandler: ({ socketId, channelName }: any, done: any) => {
            post("/chat/auth", { socket_id: socketId, channel_name: channelName })
              .then((res: any) => done(null, res))
              .catch((error) => done(error, null));
          },
        },
      });

      pusher.connection.bind("state_change", (states: any) => setConnected(states.current === "connected"));
      pusher.subscribe(`private-user.${server.user}`).bind("changed", () => {
        clearTimeout(soon);
        soon = setTimeout(() => setChanges((n) => n + 1), 250);
      });
    });

    return () => {
      gone = true;
      clearTimeout(soon);
      pusher?.disconnect();
      setConnected(false);
    };
  }, [server, signedIn, stopped]);

  useEffect(() => {
    if (changes) refresh();
    // Only when the signal arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changes]);

  useEffect(() => {
    const touched = () => {
      lastInput.current = Date.now();
    };
    // Browsers allow sound only after a click or a key.
    const wake = () => {
      const Context = window.AudioContext || (window as any).webkitAudioContext;
      if (!audio.current && Context) audio.current = new Context();
      if (audio.current?.state === "suspended") audio.current.resume();
    };

    const inputs = ["pointerdown", "keydown", "pointermove", "touchstart", "scroll"];
    inputs.forEach((name) => window.addEventListener(name, touched, { passive: true, capture: true }));
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
    const idle = setInterval(() => {
      if (Date.now() - lastInput.current > IDLE) setStopped(true);
    }, 60 * 1000);

    return () => {
      inputs.forEach((name) => window.removeEventListener(name, touched, true));
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
      clearInterval(idle);
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((old) => {
      write("af-chat-muted", old ? "0" : "1");
      return !old;
    });
  }, []);

  return (
    <ChatContext.Provider value={{ ...data, changes, connected, stopped, muted, toggleMute, refresh }}>
      {children}
      {stopped && signedIn && (
        <p role="status" className="fixed bottom-4 right-4 z-99999 rounded border border-stroke bg-white px-4 py-3 text-black shadow-default dark:border-strokedark dark:bg-boxdark dark:text-white">
          New messages are no longer being checked.{" "}
          <button type="button" className="font-medium text-primary underline" onClick={() => window.location.reload()}>
            Reload the page
          </button>
        </p>
      )}
    </ChatContext.Provider>
  );
}
