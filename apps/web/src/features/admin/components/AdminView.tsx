import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { useAdminAccess } from "../hooks/useAdmin";
import { GalleryAdmin } from "./GalleryAdmin";
import { ShowcaseAdmin } from "./ShowcaseAdmin";
import { TemplatesAdmin } from "./TemplatesAdmin";

const TABS = [
  { id: "templates", label: "Templates" },
  { id: "showcase", label: "Hero showcase" },
  { id: "gallery", label: "Live Preview apps" },
] as const;

export function AdminView() {
  const access = useAdminAccess();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("templates");

  if (access.isLoading) return <p className="p-8 text-sm text-muted">Checking access…</p>;
  if (access.isError) return <p className="p-8 text-sm text-danger">You do not have admin access.</p>;

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 space-y-6 overflow-y-auto p-6">
      <h1 className="text-2xl font-extrabold text-foreground">Site admin</h1>
      <div role="tablist" className="flex gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn("cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold", tab === item.id ? "border-lime/60 text-foreground" : "border-border text-foreground-secondary")}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "templates" ? <TemplatesAdmin /> : tab === "showcase" ? <ShowcaseAdmin /> : <GalleryAdmin />}
    </div>
  );
}
