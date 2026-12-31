// A project opened from a client's page keeps `?client=` on its edit screens, so
// saving or cancelling returns there.
export const clientQuery = (clientId?: number | string | null) => (clientId ? `?client=${clientId}` : "");

export const projectHome = (projectId: unknown, section = "details") => {
  const client = new URLSearchParams(window.location.search).get("client");

  return client && /^\d+$/.test(client) ? `/clients/${client}/projects/${projectId}?view=project&section=${section}` : `/projects/${projectId}/show`;
};
