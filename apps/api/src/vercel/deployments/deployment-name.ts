const NAME_SUFFIX_LENGTH = 6;
const MAX_VERCEL_NAME = 100;

export function deploymentName(name: string, projectId: string): string {
  const suffix = projectId.slice(-NAME_SUFFIX_LENGTH).toLowerCase();
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, MAX_VERCEL_NAME - suffix.length - 1)
    .replace(/-$/, "");
  return slug ? `${slug}-${suffix}` : `app-${suffix}`;
}
