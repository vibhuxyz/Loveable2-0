import { lazy, Suspense } from "react";
import { useDocumentTitle } from "@/shared/hooks";

const SectionCatalogPage = lazy(() =>
  import("@/features/section-catalog").then((module) => ({ default: module.SectionCatalogPage })),
);

export function SectionCatalogRoute() {
  useDocumentTitle("Sections");
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading sections</p>}>
      <SectionCatalogPage />
    </Suspense>
  );
}
