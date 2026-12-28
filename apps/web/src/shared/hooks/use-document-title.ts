import { useEffect } from "react";
import { BRAND_NAME } from "@/shared/components/brand";

export function useDocumentTitle(page: string | undefined): void {
  useEffect(() => {
    document.title = page ? `${page} · ${BRAND_NAME}` : BRAND_NAME;
    return () => {
      document.title = BRAND_NAME;
    };
  }, [page]);
}
