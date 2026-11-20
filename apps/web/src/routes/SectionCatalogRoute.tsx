import { lazy, Suspense } from "react";

const SectionCatalogPage = lazy(() =>
  import("@/features/section-catalog").then((module) => ({ default: module.SectionCatalogPage })),
);

export function SectionCatalogRoute() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading sections</p>}>
      <SectionCatalogPage />
    </Suspense>
  );
}
