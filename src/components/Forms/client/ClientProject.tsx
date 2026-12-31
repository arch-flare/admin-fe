"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import ShowProject from "../project/ShowProject";
import { card, cardHeader, linkButton } from "../project/ui";
import RecordsPanel from "./RecordsPanel";

// One of a client's projects, with everything about it, inside Clients.
const ClientProject = () => {
  const { id, projectId } = useParams<{ id: string; projectId: string }>();
  // The address right after an in app move is only reliable from the router.
  const asked = useSearchParams();
  const [view, setView] = useState(asked.get("view") === "project" ? "project" : "work");
  const [section, setSection] = useState(asked.get("section") ?? "details");

  const keep = (key: string, value: string) => {
    const address = new URL(window.location.href);
    address.searchParams.set(key, value);
    window.history.replaceState(null, "", address);
  };

  // A ref: nothing on screen changes while a call runs.
  const calling = useRef(false);
  const onCall = useCallback((on: boolean) => {
    calling.current = on;
  }, []);
  const mayLeave = () => !calling.current || window.confirm("This ends your call. Leave it?");

  const show = (next: string) => {
    if (next === view || !mayLeave()) return;
    keep("view", next);
    setView(next);
  };

  const showSection = (next: string) => {
    keep("section", next);
    setSection(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/clients/${id}`} className={linkButton} onClick={(e) => !mayLeave() && e.preventDefault()}>
        Back to the client
      </Link>

      <div className="flex flex-wrap gap-6 border-b border-stroke dark:border-strokedark" role="group" aria-label="Project view">
        {[
          ["work", "Work records"],
          ["project", "Project, files and people"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => show(key)}
            className={`border-b-2 pb-2 font-medium ${view === key ? "border-primary text-primary" : "border-transparent text-black dark:text-white"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "work" ? (
        <div className={card}>
          <h2 className={cardHeader}>Work records</h2>
          <div className="p-6.5">
            <RecordsPanel projectId={Number(projectId)} clientId={Number(id)} onCall={onCall} />
          </div>
        </div>
      ) : (
        <ShowProject projectId={Number(projectId)} clientId={Number(id)} section={section} onSection={showSection} />
      )}
    </div>
  );
};

export default ClientProject;
