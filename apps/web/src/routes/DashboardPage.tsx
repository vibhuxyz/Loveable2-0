import { useState } from "react";
import { AppHeader } from "@/app/layouts/AppHeader";
import { DashboardView } from "@/features/dashboard/components/DashboardView";
import { CreateProjectModal } from "@/features/dashboard/components/CreateProjectModal";
import type { TemplateItem } from "@/shared/templates";

export function DashboardPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateItem | null>(null);

  const handleOpenCreate = (template?: TemplateItem) => {
    setSelectedTemplate(template ?? null);
    setIsCreateOpen(true);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewProject={() => handleOpenCreate()}
      />
      <DashboardView
        searchQuery={searchQuery}
        onOpenCreate={handleOpenCreate}
      />
      <CreateProjectModal
        key={`${isCreateOpen}-${selectedTemplate?.id ?? "blank"}`}
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setSelectedTemplate(null);
        }}
      />
    </div>
  );
}
