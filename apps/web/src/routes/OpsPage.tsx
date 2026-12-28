import { AppHeader } from "@/app/layouts/AppHeader";
import { OpsView } from "@/features/ops";
import { useDocumentTitle } from "@/shared/hooks";

export function OpsPage() {
  useDocumentTitle("Ops");
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader />
      <OpsView />
    </div>
  );
}
