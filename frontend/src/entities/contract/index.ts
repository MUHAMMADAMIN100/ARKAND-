import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";

export interface PlanItem {
  id: number;
  contract_id: number;
  order: number;
  percent: number;
  amount: number;
  due_date: string | null;
  status: string;
  paid_at: string | null;
}

export interface Contract {
  id: number;
  number: string;
  lead_id: number | null;
  project_id: number | null;
  client_name: string;
  date: string;
  total_amount: number;
  schedule_scheme: number[];
  signed: boolean;
  items: PlanItem[];
}

export function useContracts() {
  return useQuery({ queryKey: ["contracts"], queryFn: async () => (await api.get("/contracts")).data as Contract[] });
}

export function useContract(id: number | undefined) {
  return useQuery({
    queryKey: ["contract", id],
    enabled: !!id,
    queryFn: async () => (await api.get(`/contracts/${id}`)).data as Contract,
  });
}

export function useContractByLead(leadId: number | undefined) {
  return useQuery({
    queryKey: ["contract", "lead", leadId],
    enabled: !!leadId,
    queryFn: async () => (await api.get(`/contracts/by-lead/${leadId}`)).data as Contract | null,
  });
}

export function useCreateContract() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { lead_id: number; schedule_scheme?: number[]; first_due_date?: string; interval_days?: number }) =>
      (await api.post("/contracts", data)).data as Contract,
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["contracts"] });
      qc.invalidateQueries({ queryKey: ["contract", "lead", c.lead_id] });
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["lead", c.lead_id] });
      toast.success(`Договор ${c.number} создан`);
    },
    onError: (e) => toast.error(apiError(e)),
  });
}

export function usePayItem(contractId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: number) =>
      (await api.post(`/contracts/${contractId}/items/${itemId}/pay`)).data as Contract,
    onMutate: async (itemId) => {
      // страница читает договор из ["contract","lead",leadId]; патчим всё семейство ["contract"]
      await qc.cancelQueries({ queryKey: ["contract"] });
      const snapshot = qc.getQueriesData<Contract | null>({ queryKey: ["contract"] });
      qc.setQueriesData<Contract | null>({ queryKey: ["contract"] }, (c) =>
        c && typeof c === "object" && "items" in c
          ? { ...c, items: c.items.map((i) => (i.id === itemId ? { ...i, status: "paid" } : i)) }
          : c,
      );
      return { snapshot };
    },
    onError: (e, _v, ctx) => {
      ctx?.snapshot?.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error(apiError(e));
    },
    onSuccess: (c) => {
      qc.setQueryData(["contract", contractId], c);
      // страница заявки читает договор из ["contract","lead",leadId] — обновляем и его
      if (c.lead_id != null) {
        qc.setQueryData(["contract", "lead", c.lead_id], c);
        qc.invalidateQueries({ queryKey: ["contract", "lead", c.lead_id] });
        qc.invalidateQueries({ queryKey: ["lead", c.lead_id] });
      }
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
      toast.success("Оплата подтверждена");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["contract", contractId] }),
  });
}

export function useStartProject(contractId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post(`/contracts/${contractId}/start-project`)).data as Contract,
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["contract", contractId] });
      if (c.lead_id != null) {
        qc.setQueryData(["contract", "lead", c.lead_id], c);
        qc.invalidateQueries({ queryKey: ["contract", "lead", c.lead_id] });
      }
      qc.invalidateQueries({ queryKey: ["projects"] });
      toast.success("Проект запущен");
    },
    onError: (e) => toast.error(apiError(e)),
  });
}

/** Открыть сформированный документ (договор/заявление/бланк) с авторизацией — через blob в новой вкладке. */
export async function openContractDoc(contractId: number, kind: "contract" | "application" | "letterhead") {
  try {
    const res = await api.get(`/contracts/${contractId}/documents/${kind}`, { responseType: "text" });
    const blob = new Blob([res.data as string], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    toast.error(apiError(e, "Не удалось открыть документ"));
  }
}
