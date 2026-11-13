import { AppHeader } from "@/app/layouts/AppHeader";
import { OpsView } from "@/features/ops";

export function OpsPage() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader />
      <OpsView />
    </div>
  );
}
