import { Link } from "@tanstack/react-router";
import { useDocumentTitle } from "@/shared/hooks";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <div className="p-6">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link to="/" className="underline">All apps</Link>
    </div>
  );
}
