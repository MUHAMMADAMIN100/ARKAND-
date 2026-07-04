import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

export type ReportKey =
  | "projects-in-work"
  | "stage-deadlines"
  | "payments-history"
  | "revisions"
  | "approvals"
  | "lost-leads"
  | "supervision-status"
  | "supervision-collection"
  | "analytics";

export function useReport<T = any>(key: ReportKey, enabled = true) {
  return useQuery({
    queryKey: ["report", key],
    enabled,
    queryFn: async () => (await api.get(`/reports/${key}`)).data as T[],
  });
}
