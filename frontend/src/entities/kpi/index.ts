import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

export interface KpiPlaceholder {
  id: number;
  scope: string;
  subject: string;
  metric: string;
  value: number | null;
  unit: string | null;
  auto: boolean;
}

export interface KpiOverview {
  computed: {
    projects_total: number;
    projects_in_work: number;
    projects_on_approval: number;
    projects_done: number;
    supervision_active: number;
    overdue_invoices: number;
    income_month: number;
  };
  placeholders: KpiPlaceholder[];
}

export function useKpi() {
  return useQuery({
    queryKey: ["kpi"],
    queryFn: async () => (await api.get("/kpi")).data as KpiOverview,
  });
}
