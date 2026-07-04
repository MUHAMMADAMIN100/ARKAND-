import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

export interface MetaOption {
  value: string;
  label: string;
  order?: number;
}

export interface Meta {
  categories: MetaOption[];
  roles: MetaOption[];
  lead_statuses: MetaOption[];
  project_statuses: MetaOption[];
  task_statuses: MetaOption[];
  stage_statuses: MetaOption[];
  service_types: MetaOption[];
  construction_stages: MetaOption[];
  stage_types: MetaOption[];
  pricing_types: MetaOption[];
}

export function useMeta() {
  return useQuery({
    queryKey: ["meta"],
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => (await api.get("/refs/meta")).data as Meta,
  });
}

export function labelOf(options: MetaOption[] | undefined, value: string | null | undefined): string {
  if (!value) return "—";
  return options?.find((o) => o.value === value)?.label ?? value;
}
