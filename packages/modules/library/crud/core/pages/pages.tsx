import { notFound } from "next/navigation";
import { describeResource, type ResourceDescriptor } from "../describe";
import { crudConfig } from "../settings";
import { ResourceForm, ResourceTable } from "../ui";

function descriptorOrNotFound(key: string): ResourceDescriptor {
  if (!Object.hasOwn(crudConfig.resources, key)) notFound();
  return describeResource(key);
}

export function ResourceListPage({ resourceKey }: { resourceKey: string }) {
  return (
    <main className="min-h-svh bg-background">
      <ResourceTable resource={descriptorOrNotFound(resourceKey)} />
    </main>
  );
}

export function ResourceCreatePage({ resourceKey }: { resourceKey: string }) {
  return (
    <main className="min-h-svh bg-background">
      <ResourceForm resource={descriptorOrNotFound(resourceKey)} />
    </main>
  );
}

export function ResourceEditPage({ resourceKey, recordId }: { resourceKey: string; recordId: string }) {
  return (
    <main className="min-h-svh bg-background">
      <ResourceForm resource={descriptorOrNotFound(resourceKey)} recordId={recordId} />
    </main>
  );
}
