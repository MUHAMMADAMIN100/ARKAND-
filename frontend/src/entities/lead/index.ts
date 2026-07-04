import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import {
  addToFamily,
  removeFromFamily,
  restoreFamily,
  snapshotFamily,
  tempId,
  updateInFamily,
} from "@/shared/api/optimistic";

export interface Brief {
  id: number;
  lead_id: number;
  category: string;
  area: number;
  floors: number;
  section_ids: number[];
  tariff_id: number | null;
  pricing_type: string;
  computed_price: number;
  manual_price: number | null;
  final_price: number;
  price_breakdown: Record<string, unknown>;
  notes: string | null;
}

export interface Lead {
  id: number;
  client_name: string;
  phone: string;
  email: string | null;
  city_id: number | null;
  address: string | null;
  category: string | null;
  area: number | null;
  floors: number | null;
  comment: string | null;
  status: string;
  reject_reason: string | null;
  created_by_id: number | null;
  brief: Brief | null;
  created_at: string | null;
}

export interface LeadInput {
  client_name: string;
  phone: string;
  email?: string | null;
  city_id?: number | null;
  address?: string | null;
  category?: string | null;
  area?: number | null;
  floors?: number | null;
  comment?: string | null;
}

export interface PriceCalc {
  price: number;
  breakdown: Record<string, any>;
  pricing_type: string;
  tariff_id: number | null;
}

export interface BriefInput {
  category: string;
  area: number;
  floors: number;
  section_ids: number[];
  tariff_id?: number | null;
  pricing_type?: string;
  manual_price?: number | null;
  notes?: string | null;
}

const LEADS = ["leads"];

export function useLeads(filters: { status?: string; search?: string } = {}) {
  return useQuery({
    queryKey: ["leads", filters],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await api.get("/leads", { params: filters });
      return res.data as Lead[];
    },
  });
}

export function useLead(id: number | undefined) {
  return useQuery({
    queryKey: ["lead", id],
    enabled: !!id,
    queryFn: async () => (await api.get(`/leads/${id}`)).data as Lead,
  });
}

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: LeadInput) => (await api.post("/leads", data)).data as Lead,
    onMutate: async (data) => {
      const snap = await snapshotFamily(qc, LEADS);
      const temp: Lead = {
        id: tempId(),
        client_name: data.client_name,
        phone: data.phone,
        email: data.email ?? null,
        city_id: data.city_id ?? null,
        address: data.address ?? null,
        category: data.category ?? null,
        area: data.area ?? null,
        floors: data.floors ?? null,
        comment: data.comment ?? null,
        status: "inquiry",
        reject_reason: null,
        created_by_id: null,
        brief: null,
        created_at: new Date().toISOString(),
      };
      addToFamily(qc, LEADS, temp);
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e, "Не удалось создать заявку"));
    },
    onSuccess: () => toast.success("Заявка создана"),
    onSettled: () => qc.invalidateQueries({ queryKey: LEADS }),
  });
}

export function useUpdateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Lead> }) =>
      (await api.patch(`/leads/${id}`, data)).data as Lead,
    onMutate: async ({ id, data }) => {
      const snap = await snapshotFamily(qc, LEADS);
      updateInFamily<Lead>(qc, LEADS, id, data);
      qc.setQueryData<Lead>(["lead", id], (l) => (l ? { ...l, ...data } : l));
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Заявка обновлена"),
    onSettled: (_d, _e, v) => {
      qc.invalidateQueries({ queryKey: LEADS });
      qc.invalidateQueries({ queryKey: ["lead", v.id] });
    },
  });
}

export function useRejectLead() {
  const update = useUpdateLead();
  return (id: number, reason: string) =>
    update.mutate({ id, data: { status: "rejected", reject_reason: reason } });
}

export function useSaveBrief(leadId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: BriefInput) => (await api.put(`/leads/${leadId}/brief`, data)).data as Brief,
    onSuccess: (brief) => {
      qc.setQueryData<Lead>(["lead", leadId], (l) => (l ? { ...l, brief, status: l.status === "inquiry" ? "brief" : l.status } : l));
      qc.invalidateQueries({ queryKey: ["lead", leadId] });
      qc.invalidateQueries({ queryKey: LEADS });
      toast.success("Бриф сохранён");
    },
    onError: (e) => toast.error(apiError(e)),
  });
}

export async function calcPrice(input: {
  category: string;
  area: number;
  floors: number;
  section_ids: number[];
  tariff_id?: number | null;
}): Promise<PriceCalc> {
  const res = await api.post("/leads/calc-price", input);
  return res.data as PriceCalc;
}
