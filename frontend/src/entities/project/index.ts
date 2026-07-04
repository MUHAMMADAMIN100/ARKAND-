import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { restoreFamily, snapshotFamily, updateInFamily } from "@/shared/api/optimistic";
import type { Stage, Task } from "@/shared/types";

export type { Stage, Task };

export interface Project {
  id: number;
  code: string;
  lead_id: number | null;
  client_name: string;
  client_phone: string | null;
  object_id: number | null;
  city_id: number | null;
  address: string | null;
  category: string;
  amount: number;
  deadline: string | null;
  status: string;
  chief_id: number | null;
  stages: Stage[];
  tasks: Task[];
  created_at: string | null;
}

export interface ProjectListItem {
  id: number;
  code: string;
  client_name: string;
  category: string;
  amount: number;
  deadline: string | null;
  status: string;
  city_id: number | null;
  created_at: string | null;
}

const PROJECTS = ["projects"];

export function useProjects(filters: { status?: string; search?: string } = {}) {
  return useQuery({
    queryKey: ["projects", filters],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get("/projects", { params: filters })).data as ProjectListItem[],
  });
}

export function useProject(id: number | undefined) {
  return useQuery({
    queryKey: ["project", id],
    enabled: !!id,
    queryFn: async () => (await api.get(`/projects/${id}`)).data as Project,
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Project> }) =>
      (await api.patch(`/projects/${id}`, data)).data as Project,
    onMutate: async ({ id, data }) => {
      const snap = await snapshotFamily(qc, PROJECTS);
      updateInFamily<ProjectListItem>(qc, PROJECTS, id, data as Partial<ProjectListItem>);
      qc.setQueryData<Project>(["project", id], (p) => (p ? { ...p, ...data } : p));
      return { snap };
    },
    onError: (e, _v, ctx) => {
      restoreFamily(qc, ctx?.snap);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Проект обновлён"),
    onSettled: (_d, _e, v) => {
      qc.invalidateQueries({ queryKey: PROJECTS });
      qc.invalidateQueries({ queryKey: ["project", v.id] });
    },
  });
}

export function useUpdateStage(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ stageId, data }: { stageId: number; data: { due_date?: string | null; status?: string } }) =>
      (await api.patch(`/projects/${projectId}/stages/${stageId}`, data)).data as Stage,
    onMutate: async ({ stageId, data }) => {
      await qc.cancelQueries({ queryKey: ["project", projectId] });
      const prev = qc.getQueryData<Project>(["project", projectId]);
      qc.setQueryData<Project>(["project", projectId], (p) =>
        p ? { ...p, stages: p.stages.map((s) => (s.id === stageId ? { ...s, ...data } : s)) } : p,
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["project", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["project", projectId] }),
  });
}

export function useCompleteStage(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (stageId: number) =>
      (await api.post(`/projects/${projectId}/stages/${stageId}/complete`)).data as Project,
    onMutate: async (stageId) => {
      await qc.cancelQueries({ queryKey: ["project", projectId] });
      const prev = qc.getQueryData<Project>(["project", projectId]);
      qc.setQueryData<Project>(["project", projectId], (p) => {
        if (!p) return p;
        const stages = p.stages.map((s) => ({ ...s }));
        const target = stages.find((s) => s.id === stageId);
        if (target) target.status = "done";
        const next = stages.find((s) => target && s.order === target.order + 1);
        if (next && next.status === "locked") next.status = "in_work";
        return { ...p, stages };
      });
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["project", projectId], ctx?.prev);
      toast.error(apiError(e, "Не удалось завершить этап"));
    },
    onSuccess: (p) => {
      qc.setQueryData(["project", projectId], p);
      toast.success("Этап завершён");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      qc.invalidateQueries({ queryKey: PROJECTS });
    },
  });
}

export function useToSupervision(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (amount: number) =>
      (await api.post(`/projects/${projectId}/to-supervision`, null, { params: { amount } })).data as Project,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supervision"] });
      toast.success("Объект переведён на авторский надзор");
    },
    onError: (e) => toast.error(apiError(e)),
  });
}
