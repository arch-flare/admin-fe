"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { download, get, getErrorMessage, post, put, remove } from "@/utils/api";
import {
  button,
  card,
  cardHeader,
  errorBox,
  input,
  linkButton,
} from "./ui";

const categories = {
  drawings: "Drawings",
  documents: "Documents",
  photos: "Photos",
  other: "Other",
};

type Category = keyof typeof categories;

interface ProjectFile {
  id: number;
  title: string;
  download_name: string;
  category: Category;
  note: string | null;
  size_bytes: number;
  shared: boolean;
  from_client: boolean;
  uploader: string | null;
  created_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
  erase_at: string | null;
}

const MAX_BYTES = 20 * 1024 * 1024;
const TOO_LARGE = "That file is larger than 20 MB.";
const accept = ".pdf,.jpg,.jpeg,.png,.heic,.heif,.doc,.docx,.xls,.xlsx,.dwg,.dxf";

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;

const day = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium" });

const uploadError = (error: any) =>
  error?.response?.status === 413
    ? TOO_LARGE
    : getErrorMessage(error, "Could not upload this file.");

const Categories = () => (
  <>
    {Object.entries(categories).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </>
);

const Check = ({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <label className="flex items-center gap-2 text-black dark:text-white">
    <input
      type="checkbox"
      className="h-4 w-4 accent-primary"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
    {label}
  </label>
);

const UploadForm = ({
  projectId,
  onUploaded,
}: {
  projectId: number;
  onUploaded: () => void;
}) => {
  const picker = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<Category>("documents");
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const [notify, setNotify] = useState(false);
  const [results, setResults] = useState<{ name: string; state: string }[]>([]);
  const [failed, setFailed] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const files = Array.from(picker.current?.files ?? []);
    setFailed([]);

    if (!files.length) return;
    if (files.length > 10) {
      setResults([{ name: "Files", state: "Pick up to 10 files at once." }]);
      setFailed([0]);
      return;
    }

    setBusy(true);
    const lines = files.map((file) => ({ name: file.name, state: "waiting" }));
    const problems: number[] = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      const show = (state: string) => {
        lines[index] = { name: file.name, state };
        setResults([...lines]);
      };

      show("uploading");

      if (file.size > MAX_BYTES) {
        problems.push(index);
        show(TOO_LARGE);
        continue;
      }

      const data = new FormData();
      data.append("file", file);
      data.append("category", category);
      data.append("note", note);
      data.append("shared", shared ? "1" : "0");
      data.append("notify", shared && notify ? "1" : "0");

      try {
        await post(`/projects/${projectId}/files`, data, { timeout: 0 });
        show("uploaded");
      } catch (error) {
        problems.push(index);
        show(uploadError(error));
      }
    }

    setFailed(problems);
    setBusy(false);
    if (picker.current) picker.current.value = "";
    if (problems.length < files.length) {
      setNote("");
      onUploaded();
    }
  };

  return (
    <form onSubmit={submit} className="mb-6 space-y-4 rounded-sm border border-stroke p-4 dark:border-strokedark">
      <div>
        <label htmlFor="project-files" className="mb-2 block text-black dark:text-white">
          Files (up to 10, 20 MB each)
        </label>
        <input id="project-files" ref={picker} type="file" multiple required accept={accept} className={input} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="file-category" className="mb-2 block text-black dark:text-white">
            Category
          </label>
          <select
            id="file-category"
            className={input}
            value={category}
            onChange={(event) => setCategory(event.target.value as Category)}
          >
            <Categories />
          </select>
        </div>
        <div>
          <label htmlFor="file-note" className="mb-2 block text-black dark:text-white">
            Note (optional)
          </label>
          <input
            id="file-note"
            className={input}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <Check label="Share with client" checked={shared} onChange={setShared} />
        <Check label="Email the client" checked={shared && notify} disabled={!shared} onChange={setNotify} />
        <button type="submit" className={button} disabled={busy}>
          {busy ? "Uploading..." : "Upload"}
        </button>
      </div>
      <div role="status">
        <ul className="space-y-1 break-words text-sm">
          {results.map((result, index) => (
            <li key={index} className={failed.includes(index) ? "text-danger" : "text-black dark:text-white"}>
              {result.name}: {result.state}
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
};

const EditForm = ({
  projectId,
  file,
  onSaved,
  onCancel,
}: {
  projectId: number;
  file: ProjectFile;
  onSaved: () => void;
  onCancel: () => void;
}) => {
  const [title, setTitle] = useState(file.title);
  const [category, setCategory] = useState<Category>(file.category);
  const [note, setNote] = useState(file.note ?? "");
  const [shared, setShared] = useState(file.shared);
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sharing = shared && !file.shared;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      // Only what was changed here, so an old page cannot undo a colleague's change.
      await put(`/projects/${projectId}/files/${file.id}`, {
        ...(title !== file.title && { title }),
        ...(category !== file.category && { category }),
        ...(note !== (file.note ?? "") && { note }),
        ...(shared !== file.shared && { shared }),
        ...(sharing && notify && { notify: true }),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save the file."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <div className={errorBox} role="alert">
          {error}
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={`title-${file.id}`} className="mb-2 block text-black dark:text-white">
            Title
          </label>
          <input
            id={`title-${file.id}`}
            className={input}
            required
            maxLength={255}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`category-${file.id}`} className="mb-2 block text-black dark:text-white">
            Category
          </label>
          <select
            id={`category-${file.id}`}
            className={input}
            value={category}
            onChange={(event) => setCategory(event.target.value as Category)}
          >
            <Categories />
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`note-${file.id}`} className="mb-2 block text-black dark:text-white">
          Note (optional)
        </label>
        <input
          id={`note-${file.id}`}
          className={input}
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <Check
          label={file.from_client ? "Shared with client (sent by the client)" : "Share with client"}
          checked={shared}
          disabled={file.from_client}
          onChange={setShared}
        />
        {sharing && <Check label="Email the client" checked={notify} onChange={setNotify} />}
        <button type="submit" className={button} disabled={busy}>
          Save
        </button>
        <button type="button" className={linkButton} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};

interface Props {
  projectId: number;
  onChange: () => void;
}

const FilesPanel = ({ projectId, onChange }: Props) => {
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [space, setSpace] = useState<{ used_bytes: number; limit_bytes: number } | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [removed, setRemoved] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // A slow answer to an earlier request must not replace a newer list.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;

    try {
      const response: any = await get(`/projects/${projectId}/files`, {
        page,
        removed: removed ? 1 : 0,
      });
      if (request !== latest.current) return;
      setFiles(response.files.data);
      setLastPage(response.files.last_page);
      setSpace(response.space);
      setError(null);
      // The last file of a later page was removed or restored.
      if (page > response.files.last_page) setPage(response.files.last_page);
    } catch (err) {
      if (request !== latest.current) return;
      setError(getErrorMessage(err, "Could not load the files."));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [projectId, page, removed]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = () => {
    setEditing(null);
    load();
    onChange();
  };

  const act = async (action: () => Promise<unknown>, fallback: string) => {
    try {
      await action();
      changed();
    } catch (err) {
      alert(getErrorMessage(err, fallback));
    }
  };

  const save = async (file: ProjectFile) => {
    try {
      await download(`/projects/${projectId}/files/${file.id}/download`, file.download_name);
      onChange();
    } catch (err) {
      alert(getErrorMessage(err, "Could not download the file."));
    }
  };

  return (
    <div className={card}>
      <h3 className={cardHeader}>Files</h3>
      <div className="p-6.5">
        <UploadForm projectId={projectId} onUploaded={changed} />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Check
            label="Show removed"
            checked={removed}
            onChange={(checked) => {
              setRemoved(checked);
              setPage(1);
              setEditing(null);
              setLoading(true);
            }}
          />
          {space && (
            <span className="text-sm">
              {space.used_bytes ? size(space.used_bytes) : "0 KB"} of {size(space.limit_bytes)} used
            </span>
          )}
        </div>

        {error ? (
          <div className={errorBox} role="alert">
            {error}
          </div>
        ) : loading ? (
          <p>Loading files...</p>
        ) : files.length === 0 ? (
          <p className="py-4 text-center">{removed ? "No removed files" : "No files yet"}</p>
        ) : (
          <ul className="divide-y divide-stroke dark:divide-strokedark">
            {files.map((file) => (
              <li key={file.id} className="py-4">
                {editing === file.id ? (
                  <EditForm projectId={projectId} file={file} onSaved={changed} onCancel={() => setEditing(null)} />
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 break-words sm:flex-1">
                      <p className="font-medium text-black dark:text-white">{file.title}</p>
                      {file.note && <p>{file.note}</p>}
                      <p className="text-sm">
                        {categories[file.category]} · {size(file.size_bytes)} · {file.uploader ?? "Unknown"} ·{" "}
                        {day(file.created_at)}
                      </p>
                      {file.deleted_at ? (
                        <p className="text-sm">
                          Removed by {file.deleted_by ?? "Unknown"}
                          {file.erase_at && ` · erased on ${day(file.erase_at)}`}
                        </p>
                      ) : (
                        file.shared && (
                          <span className="mt-2 inline-flex rounded-full bg-primary bg-opacity-10 px-3 py-1 text-sm font-medium text-primary">
                            Shared with client
                          </span>
                        )
                      )}
                    </div>
                    <div className="flex gap-4">
                      {file.deleted_at ? (
                        <button
                          type="button"
                          className={linkButton}
                          aria-label={`Restore ${file.title}`}
                          onClick={() =>
                            act(
                              () => post(`/projects/${projectId}/files/${file.id}/restore`, {}),
                              "Could not restore the file.",
                            )
                          }
                        >
                          Restore
                        </button>
                      ) : (
                        <>
                          <button type="button" className={linkButton} aria-label={`Download ${file.title}`} onClick={() => save(file)}>
                            Download
                          </button>
                          <button type="button" className={linkButton} aria-label={`Edit ${file.title}`} onClick={() => setEditing(file.id)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="text-sm font-medium text-danger hover:underline"
                            aria-label={`Remove ${file.title}`}
                            onClick={() => {
                              if (window.confirm(`Remove the file "${file.title}"? You can restore it for 30 days.`)) {
                                act(
                                  () => remove(`/projects/${projectId}/files/${file.id}`),
                                  "Could not remove the file.",
                                );
                              }
                            }}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {lastPage > 1 && (
          <div className="mt-4 flex items-center gap-4">
            <button type="button" className={linkButton} disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Newer
            </button>
            <span className="text-sm">
              Page {page} of {lastPage}
            </span>
            <button type="button" className={linkButton} disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
              Older
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default FilesPanel;
