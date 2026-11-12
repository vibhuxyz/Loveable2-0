"use client";

import { useCallback, useEffect, useState } from "react";
import { API_BASE_PATH } from "../constants";

export interface RecordRow {
  readonly id: string;
  readonly [field: string]: unknown;
}

export type RecordsState =
  | { status: "loading" }
  | { status: "failed"; message: string; httpStatus: number }
  | { status: "ready"; items: readonly RecordRow[]; nextCursor: string | null };

const SEARCH_DEBOUNCE_MS = 300;

interface ListBody {
  items: RecordRow[];
  nextCursor: string | null;
  error?: { message?: string };
}

async function fetchPage(resourceKey: string, search: string, cursor: string | null, signal: AbortSignal): Promise<RecordsState> {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`${API_BASE_PATH}/${resourceKey}?${params}`, { signal });
  const body = (await response.json().catch(() => ({}))) as Partial<ListBody>;
  if (!response.ok) return { status: "failed", httpStatus: response.status, message: body.error?.message ?? `The request failed (${response.status})` };
  return { status: "ready", items: body.items ?? [], nextCursor: body.nextCursor ?? null };
}

export function useRecords(resourceKey: string, search: string) {
  const [state, setState] = useState<RecordsState>({ status: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    const timer = setTimeout(() => {
      fetchPage(resourceKey, search, null, controller.signal).then(setState, (error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setState({ status: "failed", httpStatus: 0, message: "Could not reach the server" });
      });
    }, search ? SEARCH_DEBOUNCE_MS : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [resourceKey, search, reloadCount]);

  const loadMore = useCallback(async () => {
    if (state.status !== "ready" || !state.nextCursor) return;
    const next = await fetchPage(resourceKey, search, state.nextCursor, new AbortController().signal);
    setState(next.status === "ready" ? { ...next, items: [...state.items, ...next.items] } : next);
  }, [resourceKey, search, state]);

  return { state, loadMore, reload: () => setReloadCount((count) => count + 1) };
}
