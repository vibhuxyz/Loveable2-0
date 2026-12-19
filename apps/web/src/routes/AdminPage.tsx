import { AppHeader } from "@/app/layouts/AppHeader";
import { AdminView } from "@/features/admin";

export function AdminPage() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader />
      <AdminView />
    </div>
  );
}
