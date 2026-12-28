import { AppHeader } from "@/app/layouts/AppHeader";
import { AdminView } from "@/features/admin";
import { useDocumentTitle } from "@/shared/hooks";

export function AdminPage() {
  useDocumentTitle("Admin");
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader />
      <AdminView />
    </div>
  );
}
