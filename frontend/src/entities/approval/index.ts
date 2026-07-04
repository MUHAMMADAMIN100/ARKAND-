import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { tempId } from "@/shared/api/optimistic";

export interface Approval {
  id: number;
  project_id: number;
  stage_id: number | null;
  subject: string;
  client_approved: boolean;
  client_approved_at: string | null;
  management_approved: boolean;
  management_approved_at: string | null;
  fully_approved: boolean;
}

export function useApprovals(projectId: number | undefined) {
  return useQuery({
    queryKey: ["approvals", projectId],
    enabled: !!projectId,
    queryFn: async () => (await api.get("/approvals", { params: { project_id: projectId } })).data as Approval[],
  });
}

export function useCreateApproval(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (subject: string) =>
      (await api.post(`/approvals/project/${projectId}`, { subject })).data as Approval,
    onMutate: async (subject) => {
      await qc.cancelQueries({ queryKey: ["approvals", projectId] });
      const prev = qc.getQueryData<Approval[]>(["approvals", projectId]);
      const temp: Approval = {
        id: tempId(),
        project_id: projectId,
        stage_id: null,
        subject,
        client_approved: false,
        client_approved_at: null,
        management_approved: false,
        management_approved_at: null,
        fully_approved: false,
      };
      qc.setQueryData<Approval[]>(["approvals", projectId], (list) => [temp, ...(list ?? [])]);
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["approvals", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Согласование создано"),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["approvals", projectId] });
      qc.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function useActApproval(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, side, approved }: { id: number; side: "client" | "management"; approved: boolean }) =>
      (await api.post(`/approvals/${id}/act`, { side, approved })).data as Approval,
    onMutate: async ({ id, side, approved }) => {
      await qc.cancelQueries({ queryKey: ["approvals", projectId] });
      const prev = qc.getQueryData<Approval[]>(["approvals", projectId]);
      qc.setQueryData<Approval[]>(["approvals", projectId], (list) =>
        list?.map((a) => {
          if (a.id !== id) return a;
          const next = { ...a };
          if (side === "client") next.client_approved = approved;
          else next.management_approved = approved;
          next.fully_approved = next.client_approved && next.management_approved;
          return next;
        }),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["approvals", projectId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Отметка согласования сохранена"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["approvals", projectId] }),
  });
}
