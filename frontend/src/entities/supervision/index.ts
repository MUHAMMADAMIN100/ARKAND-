import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { addToFamily, restoreFamily, snapshotFamily, tempId, updateInFamily } from "@/shared/api/optimistic";

export interface Visit {
  id: number;
  supervision_id: number;
  date: string;
  manager_id: number | null;
  manager_name: string | null;
  photos: string[];
  report: string | null;
  construction_stage: string | null;
  stage_confirmed: boolean;
  confirmed_at: string | null;
  created_at: string | null;
}

export interface Invoice {
  id: number;
  supervision_id: number;
  period_year: number;
  period_month: number;
  amount: number;
  due_date: string | null;
  status: string;
  paid_at: string | null;
}

export interface Supervision {
  id: number;
  code: string;
  developer_name: string;
  developer_phone: string | null;
  project_id: number | null;
  object_id: number | null;
  city_id: number | null;
  address: string | null;
  supervision_amount: number;
  visit_frequency: number;
  current_stage: string;
  status: string;
  imported: boolean;
  manager_id: number | null;
  started_on: string | null;
  visits: Visit[];
  invoices: Invoice[];
  created_at: string | null;
}

export interface SupervisionListItem {
  id: number;
  code: string;
  developer_name: string;
  address: string | null;
  city_id: number | null;
  supervision_amount: number;
  current_stage: string;
  status: string;
  manager_id: number | null;
}

const SUP = ["supervision"];

export function useSupervisionList(filters: { status?: string } = {}) {
  return useQuery({
    queryKey: ["supervision", filters],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get("/supervision", { params: filters })).data as SupervisionListItem[],
  });
}

export function useSupervision(id: number | undefined) {
  return useQuery({
    queryKey: ["supervision-item", id],
    enabled: !!id,
    queryFn: async () => (await api.get(`/supervision/${id}`)).data as Supervision,
  });
}

export function useCreateSupervision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Supervision>) => (await api.post("/supervision", data)).data as Supervision,
    onMutate: async (data) => {
      const snap = await snapshotFamily(qc, SUP);
      const temp: SupervisionListItem = {
        id: tempId(),
        code: "…",
        developer_name: data.developer_name ?? "",
        address: data.address ?? null,
        city_id: data.city_id ?? null,
        supervision_amount: data.supervision_amount ?? 0,
        current_stage: data.current_stage ?? "foundation",
        status: "active",
        manager_id: data.manager_id ?? null,
      };
      addToFamily(qc, SUP, temp);
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Объект надзора создан"),
    onSettled: () => qc.invalidateQueries({ queryKey: SUP }),
  });
}

export function useUpdateSupervision(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Supervision>) => (await api.patch(`/supervision/${id}`, data)).data as Supervision,
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["supervision-item", id] });
      const prev = qc.getQueryData<Supervision>(["supervision-item", id]);
      qc.setQueryData<Supervision>(["supervision-item", id], (s) => (s ? { ...s, ...data } : s));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["supervision-item", id], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Сохранено"),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["supervision-item", id] });
      qc.invalidateQueries({ queryKey: SUP });
    },
  });
}

export function useCreateVisit(supId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { date?: string; report?: string; construction_stage?: string; stage_confirmed?: boolean }) =>
      (await api.post(`/visits/supervision/${supId}`, data)).data as Visit,
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["supervision-item", supId] });
      const prev = qc.getQueryData<Supervision>(["supervision-item", supId]);
      const temp: Visit = {
        id: tempId(),
        supervision_id: supId,
        date: data.date ?? new Date().toISOString().slice(0, 10),
        manager_id: null,
        manager_name: null,
        photos: [],
        report: data.report ?? null,
        construction_stage: data.construction_stage ?? null,
        stage_confirmed: data.stage_confirmed ?? false,
        confirmed_at: null,
        created_at: new Date().toISOString(),
      };
      qc.setQueryData<Supervision>(["supervision-item", supId], (s) =>
        s ? { ...s, visits: [temp, ...s.visits], current_stage: data.construction_stage ?? s.current_stage } : s,
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["supervision-item", supId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Обход зафиксирован"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["supervision-item", supId] }),
  });
}

export function useConfirmVisitStage(supId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (visitId: number) => (await api.post(`/visits/${visitId}/confirm-stage`)).data as Visit,
    onMutate: async (visitId) => {
      await qc.cancelQueries({ queryKey: ["supervision-item", supId] });
      const prev = qc.getQueryData<Supervision>(["supervision-item", supId]);
      qc.setQueryData<Supervision>(["supervision-item", supId], (s) =>
        s ? { ...s, visits: s.visits.map((v) => (v.id === visitId ? { ...v, stage_confirmed: true } : v)) } : s,
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["supervision-item", supId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Этап подтверждён — стройка может продолжаться"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["supervision-item", supId] }),
  });
}

export function useUploadPhotos(supId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ visitId, files }: { visitId: number; files: FileList | File[] }) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      const res = await api.post(`/visits/${visitId}/photos`, fd);
      return res.data as Visit;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supervision-item", supId] });
      toast.success("Фото загружены");
    },
    onError: (e) => toast.error(apiError(e)),
  });
}

/* ---- Начисления (сбор оплат) ---- */
export function useAllInvoices(status?: string) {
  return useQuery({
    queryKey: ["invoices", status ?? "all"],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get("/supervision/invoices", { params: status ? { status } : {} })).data as Invoice[],
  });
}

export function usePayInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (invoiceId: number) => (await api.post(`/supervision/invoices/${invoiceId}/pay`)).data as Invoice,
    onMutate: async (invoiceId) => {
      await qc.cancelQueries({ queryKey: ["invoices"] });
      const snapInv = await snapshotFamily(qc, ["invoices"]);
      updateInFamily<Invoice>(qc, ["invoices"], invoiceId, { status: "paid" });
      // обновляем вложенные начисления в открытых карточках надзора
      const snapDetail = qc.getQueriesData<Supervision>({ queryKey: ["supervision-item"] });
      qc.setQueriesData<Supervision>({ queryKey: ["supervision-item"] }, (s) =>
        s ? { ...s, invoices: s.invoices.map((i) => (i.id === invoiceId ? { ...i, status: "paid" } : i)) } : s,
      );
      return { snapInv, snapDetail };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snapInv);
      restoreFamily(qc, ctx?.snapDetail);
      toast.error(apiError(e));
    },
    onSuccess: (inv) => {
      qc.invalidateQueries({ queryKey: ["supervision-item", inv.supervision_id] });
      qc.invalidateQueries({ queryKey: ["finance", "summary"] });
      toast.success("Оплата надзора отмечена");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["invoices"] }),
  });
}

export function useImportSupervision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post("/supervision/import", fd);
      return res.data as { imported: number };
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: SUP });
      toast.success(`Импортировано объектов: ${r.imported}`);
    },
    onError: (e) => toast.error(apiError(e, "Не удалось импортировать файл")),
  });
}

export function useRunBilling() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post("/supervision/run-billing")).data as { invoices_created: number; overdue_marked: number },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: SUP });
      toast.success(`Начислено: ${r.invoices_created}, просрочек: ${r.overdue_marked}`);
    },
    onError: (e) => toast.error(apiError(e)),
  });
}
