import { ResourceListPage } from "@/modules/crud/core/pages";

export default async function Page({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  return <ResourceListPage resourceKey={resource} />;
}
