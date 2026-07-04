import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { tempId } from "@/shared/api/optimistic";

export interface AdditionalService {
  id: number;
  project_id: number;
  type: string;
  title: string;
  description: string | null;
  price: number;
  area: number | null;
  performer_id: number | null;
  is_paid: boolean;
  created_at: string | null;
}

export interface AdditionalInput {
  type: string;
  title: string;
  description?: string | null;
  price?: number | null;
  area?: number | null;
  performer_id?: number | null;
}

export function useAdditional(projectId: number | undefined) {
  return useQuery({
    queryKey: ["additional", projectId],
    enabled: !!projectId,
    queryFn: async () => (await api.get("/additional", { params: { project_id: projectId } })).data as AdditionalService[],
  });
}

export function useCreateAdditional(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: AdditionalInput) =>
      (await api.post("/additional", data, { params: { project_id: projectId } })).data as AdditionalService,
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["additional", projectId] });
      const prev = qc.getQueryData<AdditionalService[]>(["additional", projectId]);
      const temp: AdditionalService = {
        id: tempId(),
        project_id: projectId,
        type: data.type,
        title: data.title,
        description: data.description ?? null,
        price: data.price ?? 0,
        area: data.area ?? null,
        performer_id: data.performer_id ?? null,
        is_paid: false,
        created_at: new Date().toISOString(),
      };
      qc.setQueryData<AdditionalService[]>(["additional", projectId], (list) => [temp, ...(list ?? [])]);
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["additional", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Доп. услуга добавлена"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["additional", projectId] }),
  });
}

export function useUpdateAdditional(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<AdditionalInput & { is_paid: boolean }> }) =>
      (await api.patch(`/additional/${id}`, data)).data as AdditionalService,
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: ["additional", projectId] });
      const prev = qc.getQueryData<AdditionalService[]>(["additional", projectId]);
      qc.setQueryData<AdditionalService[]>(["additional", projectId], (list) =>
        list?.map((s) => (s.id === id ? ({ ...s, ...data } as AdditionalService) : s)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["additional", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["additional", projectId] }),
  });
}

export function useDeleteAdditional(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/additional/${id}`)).data,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["additional", projectId] });
      const prev = qc.getQueryData<AdditionalService[]>(["additional", projectId]);
      qc.setQueryData<AdditionalService[]>(["additional", projectId], (list) => list?.filter((s) => s.id !== id));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["additional", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Удалено"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["additional", projectId] }),
  });
}

export async function geodesyPrice(category: string, area: number): Promise<number> {
  const res = await api.get("/additional/geodesy-price", { params: { category, area } });
  return (res.data as { price: number }).price;
}
