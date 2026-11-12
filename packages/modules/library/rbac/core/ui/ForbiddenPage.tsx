import Link from "next/link";
import { Button } from "@/components/ui/button";

export function ForbiddenPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">403</h1>
      <p className="text-muted-foreground">You do not have permission to see this page.</p>
      <Button asChild>
        <Link href="/">Back to the home page</Link>
      </Button>
    </main>
  );
}
