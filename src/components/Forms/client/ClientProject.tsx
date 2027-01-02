"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Briefcase, ClipboardList, FileSignature, FileText, History, Image as Photos, LucideIcon, MessageSquare, TrendingUp, Users } from "lucide-react";
import { useChat } from "@/contexts/ChatContext";
import { get } from "@/utils/api";
import ShowProject from "../project/ShowProject";
import ChatPanel from "./ChatPanel";
import ContractPanel from "./ContractPanel";
import { heading, keepInAddress, panel, Pill, Trail } from "./chrome";
import RecordsPanel from "./RecordsPanel";

// One menu for everything about the project. The client group are views of their
// own; the rest are sections of the project view.
const MENU: { title: string; items: [string, string, LucideIcon][] }[] = [
  {
    title: "Client",
    items: [
      ["work", "Work records", ClipboardList],
      ["contract", "Contract", FileSignature],
      ["chat", "Chat", MessageSquare],
    ],
  },
  {
    title: "Project",
    items: [
      ["details", "Details", Briefcase],
      ["people", "People", Users],
      ["progress", "Progress", TrendingUp],
      ["photos", "Photos", Photos],
      ["files", "Files", FileText],
      ["history", "History", History],
    ],
  },
];

const VIEWS = ["work", "contract", "chat"];

interface Owner {
  name: string;
  projects: { id: number; title: string; status: string }[];
}

// One of a client's projects, with everything about it, inside Clients.
const ClientProject = () => {
  const { id, projectId } = useParams<{ id: string; projectId: string }>();
  const router = useRouter();
  // The address right after an in app move is only reliable from the router.
  const asked = useSearchParams();
  const wanted = asked.get("view");
  const [view, setView] = useState(wanted && [...VIEWS, "project"].includes(wanted) ? wanted : "work");
  const [section, setSection] = useState(asked.get("section") ?? "details");
  const chat = useChat();
  const unread = chat.projects.find((p) => p.id === Number(projectId))?.unread ?? 0;
  const notSent = chat.failed[projectId] ?? 0;

  // Only for the title and the project switcher; the page works without it.
  const [owner, setOwner] = useState<Owner | null>(null);
  useEffect(() => {
    get(`/clients/${id}`)
      .then((response: any) => setOwner(response.client))
      .catch(() => {});
  }, [id]);
  const project = owner?.projects.find((p) => p.id === Number(projectId));

  // A link from the side menu can ask for the chat while this page is open.
  useEffect(() => {
    if (wanted === "chat") setView("chat");
  }, [wanted]);

  // A ref: nothing on screen changes while a call runs.
  const calling = useRef(false);
  const onCall = useCallback((on: boolean) => {
    calling.current = on;
  }, []);
  const mayLeave = () => {
    if (calling.current && !window.confirm("This ends your call. Leave it?")) return false;
    // The call goes with the screen it was on.
    calling.current = false;
    return true;
  };
  const guard = (e: React.MouseEvent) => {
    if (!mayLeave()) e.preventDefault();
  };

  const open = view === "project" ? section : view;

  const show = (next: string) => {
    if (next === open || !mayLeave()) return;

    if (VIEWS.includes(next)) {
      keepInAddress({ view: next });
      setView(next);
    } else {
      keepInAddress({ view: "project", section: next });
      setView("project");
      setSection(next);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Trail
        crumbs={[
          { label: "Clients", href: "/clients", onClick: guard },
          { label: owner?.name ?? "Client", href: `/clients/${id}`, onClick: guard },
          { label: project?.title ?? "Project" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className={`text-title-md2 ${heading}`}>{project?.title ?? "Project"}</h1>
          {project && (
            <span className="capitalize">
              <Pill tone={project.status === "completed" ? "green" : project.status === "in_progress" ? "amber" : "grey"}>
                {project.status.replace("_", " ")}
              </Pill>
            </span>
          )}
        </div>
        {owner && owner.projects.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            Switch project
            <select
              className="rounded-md border border-stroke bg-white px-3 py-1.5 text-black dark:border-strokedark dark:bg-boxdark dark:text-white"
              value={projectId}
              onChange={(e) => mayLeave() && router.push(`/clients/${id}/projects/${e.target.value}`)}
            >
              {owner.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Project menu" className={`${panel} flex flex-wrap gap-1 p-2 lg:sticky lg:top-24 lg:flex-col`}>
          {MENU.map((group) => (
            <div key={group.title} className="contents lg:flex lg:flex-col lg:gap-1">
              <p className="hidden px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-bodydark2 lg:block">{group.title}</p>
              {group.items.map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  aria-current={open === key ? "page" : undefined}
                  onClick={() => show(key)}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium ${open === key ? "bg-primary text-white" : "text-black hover:bg-gray-2 dark:text-white dark:hover:bg-meta-4"}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                  {key === "chat" && unread > 0 && (
                    <span className="ml-auto rounded-full bg-white dark:bg-boxdark">
                      <Pill tone="red">{unread} new</Pill>
                    </span>
                  )}
                  {key === "chat" && notSent > 0 && (
                    <span className="ml-auto rounded-full bg-white dark:bg-boxdark">
                      <Pill tone="amber">{notSent} not sent</Pill>
                    </span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="min-w-0">
          {view === "work" ? (
            <div className={`${panel} p-5 md:p-6`}>
              <h2 className={`mb-1 text-lg ${heading}`}>Work records</h2>
              <RecordsPanel key={projectId} projectId={Number(projectId)} clientId={Number(id)} onCall={onCall} />
            </div>
          ) : view === "contract" ? (
            <div className={`${panel} p-5 md:p-6`}>
              <h2 className={`mb-3 text-lg ${heading}`}>Contract</h2>
              <ContractPanel key={projectId} projectId={Number(projectId)} />
            </div>
          ) : view === "chat" ? (
            <div className={`${panel} p-5 md:p-6`}>
              <h2 className={`mb-3 text-lg ${heading}`}>Chat</h2>
              <ChatPanel key={projectId} projectId={Number(projectId)} />
            </div>
          ) : (
            <ShowProject key={projectId} projectId={Number(projectId)} clientId={Number(id)} section={section} />
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientProject;
