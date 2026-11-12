"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_BASE_PATH } from "../constants";
import type { ResourceDescriptor } from "../describe";
import { CellValue } from "./CellValue";
import { ConfirmDelete } from "./ConfirmDelete";
import { useRecords, type RecordRow } from "./use-records";

const SKELETON_ROWS = [0, 1, 2, 3];

function ErrorMessage({ message, httpStatus }: { message: string; httpStatus: number }) {
  return (
    <p role="alert" className="p-8 text-center text-destructive">
      {message}{" "}
      {httpStatus === 401 && (
        <Button asChild variant="link" className="h-auto p-0">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      )}
    </p>
  );
}

export function ResourceTable({ resource }: { resource: ResourceDescriptor }) {
  const [search, setSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<RecordRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { state, loadMore, reload } = useRecords(resource.key, search);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    const response = await fetch(`${API_BASE_PATH}/${resource.key}/${pendingDelete.id}`, { method: "DELETE" });
    const failure = response.ok ? null : ((await response.json().catch(() => null)) as { error?: { message?: string } } | null);
    setDeleteError(response.ok ? null : (failure?.error?.message ?? "Could not delete this record"));
    setIsDeleting(false);
    setPendingDelete(null);
    reload();
  }

  return (
    <section className="mx-auto w-full max-w-5xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">{resource.label}</h1>
        <Button asChild>
          <Link href={`/admin/${resource.key}/new`}>New {resource.singularLabel.toLowerCase()}</Link>
        </Button>
      </div>
      {resource.isSearchable && (
        <div className="relative mt-6">
          <Label htmlFor="resource-search" className="sr-only">
            Search {resource.label}
          </Label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input id="resource-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" className="h-12 rounded-2xl pl-12" />
        </div>
      )}
      {deleteError && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {deleteError}
        </p>
      )}
      <Card className="mt-6 gap-0 overflow-hidden rounded-3xl py-0">
        {state.status === "loading" && (
          <div className="flex flex-col gap-3 p-6" aria-busy="true">
            {SKELETON_ROWS.map((row) => (
              <Skeleton key={row} className="h-10 w-full" />
            ))}
          </div>
        )}
        {state.status === "failed" && <ErrorMessage message={state.message} httpStatus={state.httpStatus} />}
        {state.status === "ready" && state.items.length === 0 && <p className="p-8 text-center text-muted-foreground">{search ? "No records match your search." : "No records yet."}</p>}
        {state.status === "ready" && state.items.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                {resource.columns.map((column) => (
                  <TableHead key={column.name}>{column.label}</TableHead>
                ))}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {state.items.map((item) => (
                <TableRow key={item.id}>
                  {resource.columns.map((column) => (
                    <TableCell key={column.name}>
                      <CellValue field={column} value={item[column.name]} />
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/admin/${resource.key}/${item.id}`}>Edit</Link>
                    </Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setPendingDelete(item)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {state.status === "ready" && state.nextCursor && (
        <div className="mt-6 text-center">
          <Button variant="outline" onClick={loadMore}>
            Load more
          </Button>
        </div>
      )}
      <ConfirmDelete isOpen={pendingDelete !== null} label={resource.singularLabel} isPending={isDeleting} onConfirm={confirmDelete} onCancel={() => setPendingDelete(null)} />
    </section>
  );
}
