import { ResourceEditPage } from "@/modules/crud/core/pages";

export default async function Page({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = await params;
  return <ResourceEditPage resourceKey={resource} recordId={id} />;
}
