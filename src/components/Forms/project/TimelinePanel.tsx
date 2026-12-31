"use client";

import { useRouter } from "next/navigation";
import { Edit, Plus, Trash2 } from "lucide-react";
import { getErrorMessage, getFullImageUrl, remove } from "@/utils/api";
import { clientQuery } from "./home";

export interface Timeline {
    id: number;
    title: string;
    description: string;
    timeline_date: string;
    client_visible: boolean;
    images: { id: number; image_path: string }[];
}

// The words only, for a short preview. Parsing this way runs nothing.
const plainText = (html: string) => {
    // A space after each block keeps its words apart from the next one.
    const spaced = html.replace(/<\/(p|h[1-6]|li|div|td|th)>|<br\s*\/?>/gi, "$& ");
    const { body } = new DOMParser().parseFromString(spaced, "text/html");
    body.querySelectorAll("script, style").forEach((element) => element.remove());

    return body.textContent ?? "";
};

interface Props {
    projectId: number;
    clientId?: number;
    timelines: Timeline[];
    onDeleted: (timelineId: number) => void;
}

const TimelinePanel = ({ projectId, clientId, timelines, onDeleted }: Props) => {
    const router = useRouter();

    // Newest date first, then the latest added.
    const sorted = [...timelines].sort(
        (a, b) => b.timeline_date.localeCompare(a.timeline_date) || b.id - a.id
    );

    const handleDelete = async (timeline: Timeline) => {
        if (!window.confirm(`Delete the timeline entry "${timeline.title}"?`)) return;

        try {
            await remove(`/projects/${projectId}/timelines/${timeline.id}`);
            onDeleted(timeline.id);
        } catch (err) {
            alert(getErrorMessage(err, "Could not delete the timeline entry."));
        }
    };

    return (
        <div className="rounded-sm border border-stroke bg-white shadow-default dark:border-strokedark dark:bg-boxdark">
            <div className="border-b border-stroke px-6.5 py-4 dark:border-strokedark">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="font-medium text-black dark:text-white">Project Timeline</h3>
                    <button
                        type="button"
                        onClick={() => router.push(`/projects/${projectId}/timelines/add${clientQuery(clientId)}`)}
                        className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-white hover:bg-opacity-90"
                    >
                        <Plus size={16} />
                        Add Timeline
                    </button>
                </div>
            </div>

            <div className="p-6.5">
                {sorted.length === 0 ? (
                    <div className="py-8 text-center">No timeline entries yet</div>
                ) : (
                    <ul className="space-y-6">
                        {sorted.map((timeline) => (
                            <li key={timeline.id} className="rounded-sm border border-stroke p-4 dark:border-strokedark">
                                <div className="mb-3 flex items-start justify-between gap-3">
                                    <div>
                                        <h4 className="text-lg font-semibold text-black dark:text-white">
                                            {timeline.title}
                                        </h4>
                                        <p className="text-sm">
                                            {new Date(timeline.timeline_date).toLocaleDateString()}
                                        </p>
                                        {timeline.client_visible && (
                                            <span className="mt-2 inline-flex rounded-full bg-primary bg-opacity-10 px-3 py-1 text-sm font-medium text-primary">
                                                Shared with client
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex gap-1">
                                        <button
                                            type="button"
                                            onClick={() => router.push(`/projects/${projectId}/timelines/edit/${timeline.id}${clientQuery(clientId)}`)}
                                            className="p-2 text-primary hover:opacity-80"
                                            aria-label={`Edit ${timeline.title}`}
                                            title="Edit"
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(timeline)}
                                            className="p-2 text-danger hover:opacity-80"
                                            aria-label={`Delete ${timeline.title}`}
                                            title="Delete"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>

                                <p className="line-clamp-3 break-words">{plainText(timeline.description)}</p>

                                {timeline.images.length > 0 && (
                                    <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                                        {timeline.images.map((image, index) => (
                                            <img
                                                key={image.id}
                                                src={getFullImageUrl(image.image_path)}
                                                alt={`${timeline.title}, photo ${index + 1}`}
                                                className="aspect-square w-full rounded-lg object-cover"
                                            />
                                        ))}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default TimelinePanel;
