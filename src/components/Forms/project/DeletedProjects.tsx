"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { get, getErrorMessage, post } from "@/utils/api";
import { card, errorBox, linkButton, noticeBox } from "./ui";

interface DeletedProject {
  id: number;
  title: string;
  location: string;
  deleted_at: string;
  deleted_by: string | null;
}

const DeletedProjects = () => {
  const [projects, setProjects] = useState<DeletedProject[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response: any = await get("/deleted-projects", { page });
      const { data, last_page } = response.projects;

      // Restoring the last one on a page leaves it empty: step back.
      if (data.length === 0 && page > last_page) {
        setPage(last_page);
        return;
      }

      setProjects(data);
      setLastPage(last_page);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load deleted projects."));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (id: number) => {
    setBusyId(id);
    setError(null);
    setNotice(null);

    try {
      const response: any = await post(`/deleted-projects/${id}/restore`);
      setNotice(response.message);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Could not restore the project."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={`${card} flex flex-col gap-4 p-6.5`}>
      <Link href="/projects" className={linkButton}>
        Back to all projects
      </Link>

      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}
      {notice && <div className={noticeBox}>{notice}</div>}

      {loading ? (
        <p>Loading deleted projects...</p>
      ) : projects.length === 0 ? (
        <p>No deleted projects.</p>
      ) : (
        <ul className="divide-y divide-stroke dark:divide-strokedark">
          {projects.map((project) => (
            <li
              key={project.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="font-medium text-black dark:text-white">
                  {project.title}
                </p>
                <p className="text-sm">
                  {project.location} · deleted{" "}
                  {new Date(project.deleted_at).toLocaleDateString()}
                  {project.deleted_by && ` by ${project.deleted_by}`}
                </p>
              </div>
              <button
                type="button"
                className={linkButton}
                disabled={busyId === project.id}
                onClick={() => restore(project.id)}
              >
                {busyId === project.id ? "Restoring..." : "Restore"}
              </button>
            </li>
          ))}
        </ul>
      )}

      {lastPage > 1 && (
        <div className="flex gap-4">
          <button
            type="button"
            className={linkButton}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className={linkButton}
            disabled={page >= lastPage}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default DeletedProjects;
