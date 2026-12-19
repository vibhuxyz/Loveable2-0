export const hostingKeys = {
  project: (projectId: string) => ["hosting", projectId] as const,
  domains: (projectId: string) => ["hosting", projectId, "domains"] as const,
};
