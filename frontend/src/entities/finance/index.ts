import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { addToFamily, restoreFamily, snapshotFamily, tempId } from "@/shared/api/optimistic";

export interface Payment {
  id: number;
  kind: string;
  method: string;
  project_id: number | null;
  supervision_id: number | null;
  plan_item_id: number | null;
  invoice_id: number | null;
  additional_service_id: number | null;
  amount: number;
  paid_on: string;
  comment: string | null;
  confirmed_by_id: number | null;
  created_at: string | null;
}

export interface Expense {
  id: number;
  title: string;
  category: string | null;
  amount: number;
  method: string;
  spent_on: string;
  comment: string | null;
  status: string;
  votes: Record<string, boolean>;
  created_by_id: number | null;
  created_at: string | null;
}

export interface FinanceSummary {
  income_total: number;
  income_contract: number;
  income_additional: number;
  income_supervision: number;
  expense_total: number;
  profit: number;
  receivables_contract: number;
  receivables_supervision: number;
}

export function useFinanceSummary() {
  return useQuery({
    queryKey: ["finance", "summary"],
    queryFn: async () => (await api.get("/finance/summary")).data as FinanceSummary,
  });
}

export function usePayments(filters: { project_id?: number; supervision_id?: number; kind?: string } = {}) {
  return useQuery({
    queryKey: ["payments", filters],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get("/finance/payments", { params: filters })).data as Payment[],
  });
}

export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Payment>) => (await api.post("/finance/payments", data)).data as Payment,
    onMutate: async (data) => {
      const snap = await snapshotFamily(qc, ["payments"]);
      const temp: Payment = {
        id: tempId(),
        kind: data.kind ?? "contract",
        method: data.method ?? "cash",
        project_id: data.project_id ?? null,
        supervision_id: data.supervision_id ?? null,
        plan_item_id: data.plan_item_id ?? null,
        invoice_id: data.invoice_id ?? null,
        additional_service_id: data.additional_service_id ?? null,
        amount: data.amount ?? 0,
        paid_on: data.paid_on ?? new Date().toISOString().slice(0, 10),
        comment: data.comment ?? null,
        confirmed_by_id: null,
        created_at: new Date().toISOString(),
      };
      addToFamily(qc, ["payments"], temp);
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Поступление зафиксировано"),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
    },
  });
}

export function useExpenses(status?: string) {
  return useQuery({
    queryKey: ["expenses", status ?? "all"],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get("/finance/expenses", { params: status ? { status } : {} })).data as Expense[],
  });
}

export function useCreateExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { title: string; category?: string; amount: number; method?: string; comment?: string }) =>
      (await api.post("/finance/expenses", data)).data as Expense,
    onMutate: async (data) => {
      const snap = await snapshotFamily(qc, ["expenses"]);
      const temp: Expense = {
        id: tempId(),
        title: data.title,
        category: data.category ?? null,
        amount: data.amount,
        method: data.method ?? "cash",
        spent_on: new Date().toISOString().slice(0, 10),
        comment: data.comment ?? null,
        status: "approved_auto", // сервер уточнит (крупный → pending)
        votes: {},
        created_by_id: null,
        created_at: new Date().toISOString(),
      };
      addToFamily(qc, ["expenses"], temp);
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e));
    },
    onSuccess: (e) => {
      if (e.status === "pending") toast.info("Крупный расход отправлен на согласование владельцам");
      else toast.success("Расход проведён");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
    },
  });
}

export function useVoteExpense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, approve }: { id: number; approve: boolean }) =>
      (await api.post(`/finance/expenses/${id}/vote`, { approve })).data as Expense,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
      toast.success("Голос учтён");
    },
    onError: (e) => toast.error(apiError(e)),
  });
}
