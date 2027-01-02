"use client";

import { useEffect, useState } from "react";
import { get, getErrorMessage } from "@/utils/api";
import { card, cardHeader, errorBox, linkButton } from "./ui";

interface Row {
  id: number;
  action: string;
  actor: string | null;
  details: {
    name?: string;
    from?: string;
    to?: string;
    fields?: string[];
    self_service?: boolean;
  } | null;
  created_at: string;
}

const labels: Record<string, string> = {
  "member.added": "Client added",
  "member.kind_changed": "Client type changed",
  "member.ended": "Client removed",
  "project.created": "Project created",
  "project.updated": "Project edited",
  "project.published": "Shown on the website",
  "project.hidden": "Hidden from the website",
  "project.deleted": "Project deleted",
  "project.restored": "Project restored",
  "access.refused": "Access refused",
  "invitation.sent": "Invitation sent",
  "invitation.accepted": "Invitation accepted",
  "client.notified": "Client notified",
  "timeline.shared": "Update shared with client",
  "timeline.unshared": "Update no longer shared",
  "record.created": "Work record added",
  "meeting.joined": "Joined a meeting",
  "chat.removed": "Removed a chat message",
  "record.updated": "Work record edited",
  "record.status_changed": "Work record status changed",
  "record.deleted": "Work record deleted",
  "attachment.uploaded": "File uploaded",
  "attachment.updated": "File edited",
  "attachment.shared": "File shared with client",
  "attachment.unshared": "File no longer shared",
  "attachment.removed": "File removed",
  "attachment.restored": "File restored",
  "attachment.erased": "File erased",
  "contract.drafted": "Contract drafted",
  "contract.sent": "Contract sent to client",
  "contract.recalled": "Contract taken back",
  "contract.cancelled": "Contract cancelled",
  "contract.deleted": "Contract draft deleted",
  "contract.details_added": "Client added contract details",
  "contract.signed": "Contract signed",
  "attachment.downloaded": "File downloaded",
};

const describe = ({ action, details }: Row) => {
  const parts = [
    details?.name,
    details?.from && details?.to
      ? `${details.from} to ${details.to}`
      : details?.to || details?.from,
    details?.fields?.join(", "),
  ].filter(Boolean);

  const label =
    action === "invitation.sent" && details?.self_service
      ? "Client asked for a new invitation"
      : labels[action] ?? action;

  return `${label}${parts.length ? `: ${parts.join(", ")}` : ""}`;
};

const ProjectHistory = ({ projectId }: { projectId: number }) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const response: any = await get(`/projects/${projectId}/activity`, {
          page,
        });
        setRows(response.activity.data);
        setLastPage(response.activity.last_page);
        setError(null);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load the history."));
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [projectId, page]);

  return (
    <div className={card}>
      <h3 className={cardHeader}>History</h3>
      <div className="p-6.5">
        {error ? (
          <div className={errorBox} role="alert">
            {error}
          </div>
        ) : loading ? (
          <p>Loading history...</p>
        ) : rows.length === 0 ? (
          <p>Nothing recorded yet.</p>
        ) : (
          <ul className="divide-y divide-stroke dark:divide-strokedark">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="text-black dark:text-white">{describe(row)}</span>
                <span className="text-sm">
                  {row.actor ??
                    (row.action === "attachment.erased" ? "System" : "Unknown")}{" "}
                  ·{" "}
                  {new Date(row.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}

        {lastPage > 1 && (
          <div className="mt-4 flex items-center gap-4">
            <button
              type="button"
              className={linkButton}
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Newer
            </button>
            <span className="text-sm">
              Page {page} of {lastPage}
            </span>
            <button
              type="button"
              className={linkButton}
              disabled={page >= lastPage}
              onClick={() => setPage(page + 1)}
            >
              Older
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectHistory;
