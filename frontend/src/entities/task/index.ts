import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { tempId } from "@/shared/api/optimistic";
import type { Task } from "@/shared/types";

export interface TaskInput {
  project_id: number;
  title: string;
  description?: string | null;
  stage_id?: number | null;
  assignee_id?: number | null;
  assignee_role?: string | null;
  due_date?: string | null;
}

export function useTasks(projectId: number | undefined) {
  return useQuery({
    queryKey: ["tasks", projectId],
    enabled: !!projectId,
    queryFn: async () => (await api.get("/tasks", { params: { project_id: projectId } })).data as Task[],
  });
}

export function useMyTasks() {
  return useQuery({
    queryKey: ["tasks", "my"],
    queryFn: async () => (await api.get("/tasks/my")).data as Task[],
  });
}

export function useCreateTask(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: TaskInput) => (await api.post("/tasks", data)).data as Task,
    onMutate: async (data) => {
      await qc.cancelQueries({ queryKey: ["tasks", projectId] });
      const prev = qc.getQueryData<Task[]>(["tasks", projectId]);
      const temp: Task = {
        id: tempId(),
        project_id: projectId,
        stage_id: data.stage_id ?? null,
        title: data.title,
        description: data.description ?? null,
        assignee_id: data.assignee_id ?? null,
        assignee_role: data.assignee_role ?? null,
        due_date: data.due_date ?? null,
        status: "todo",
        created_by_id: null,
        created_at: new Date().toISOString(),
      };
      qc.setQueryData<Task[]>(["tasks", projectId], (list) => [temp, ...(list ?? [])]);
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["tasks", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Задача создана"),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["tasks", projectId] });
      qc.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function useUpdateTask(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Task> }) =>
      (await api.patch(`/tasks/${id}`, data)).data as Task,
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey: ["tasks", projectId] });
      const prev = qc.getQueryData<Task[]>(["tasks", projectId]);
      qc.setQueryData<Task[]>(["tasks", projectId], (list) =>
        list?.map((t) => (t.id === id ? { ...t, ...data } : t)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["tasks", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["tasks", projectId] }),
  });
}

export function useDeleteTask(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/tasks/${id}`)).data,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["tasks", projectId] });
      const prev = qc.getQueryData<Task[]>(["tasks", projectId]);
      qc.setQueryData<Task[]>(["tasks", projectId], (list) => list?.filter((t) => t.id !== id));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["tasks", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Задача удалена"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["tasks", projectId] }),
  });
}
