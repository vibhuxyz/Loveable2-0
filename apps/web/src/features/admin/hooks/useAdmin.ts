import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../api/adminApi";

const ADMIN_STALE_MS = 30_000;
const SITE_KEYS = [["admin"], ["site-templates"], ["site-showcase"], ["gallery"]] as const;

export function useAdminAccess() {
  return useQuery({ queryKey: ["admin", "access"], queryFn: adminApi.checkAccess, retry: false, staleTime: ADMIN_STALE_MS });
}

export function useAdminTemplates() {
  return useQuery({ queryKey: ["admin", "templates"], queryFn: adminApi.listTemplates, staleTime: ADMIN_STALE_MS });
}

export function useAdminShowcase() {
  return useQuery({ queryKey: ["admin", "showcase"], queryFn: adminApi.listShowcase, staleTime: ADMIN_STALE_MS });
}

export function useAdminGallery() {
  return useQuery({ queryKey: ["admin", "gallery"], queryFn: adminApi.listGallery, staleTime: ADMIN_STALE_MS });
}

export function useAdminMutation<Variables>(mutationFn: (variables: Variables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(SITE_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}
