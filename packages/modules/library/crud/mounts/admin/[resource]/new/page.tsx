import { ResourceCreatePage } from "@/modules/crud/core/pages";

export default async function Page({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  return <ResourceCreatePage resourceKey={resource} />;
}
