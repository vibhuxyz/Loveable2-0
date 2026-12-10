export const TODOS_PAGE = "src/app/todos/page.tsx";
export const REDIRECT_ROUTE = "src/app/go/route.ts";

export const BROKEN_TODOS = `"use client";

import { useEffect } from "react";

export default function TodosPage() {
  useEffect(() => {
    throw new Error("todos failed to load");
  }, []);
  return (
    <main>
      <h1>Todos</h1>
      <p>Your list of things to do today, kept in one place.</p>
    </main>
  );
}
`;

export const FIXED_TODOS = `export default function TodosPage() {
  return (
    <main>
      <h1>Todos</h1>
      <p>Your list of things to do today, kept in one place.</p>
    </main>
  );
}
`;

export const BUILD_BREAKING_TODOS = `export default function TodosPage() {
  const count: number = "not a number";
  return <main>{count}</main>;
}
`;

export const CROSS_ORIGIN_REDIRECT = `export function GET(): Response {
  return Response.redirect("https://accounts.example.com/login?token=leaked-token-value", 302);
}
`;
