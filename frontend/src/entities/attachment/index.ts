import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";

export interface Attachment {
  id: number;
  entity_type: string;
  entity_id: number;
  filename: string;
  url: string;
  content_type: string | null;
  size: number | null;
  uploaded_by_id: number | null;
  created_at: string | null;
}

export function useAttachments(entityType: string, entityId: number | undefined) {
  return useQuery({
    queryKey: ["attachments", entityType, entityId],
    enabled: !!entityId,
    queryFn: async () =>
      (await api.get("/attachments", { params: { entity_type: entityType, entity_id: entityId } })).data as Attachment[],
  });
}

export function useUploadAttachments(entityType: string, entityId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: FileList | File[]) => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      return (await api.post(`/attachments/${entityType}/${entityId}`, fd)).data as Attachment[];
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attachments", entityType, entityId] });
      toast.success("Файлы загружены");
    },
    onError: (e) => toast.error(apiError(e, "Не удалось загрузить файлы")),
  });
}

export function useDeleteAttachment(entityType: string, entityId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await api.delete(`/attachments/${id}`)).data,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["attachments", entityType, entityId] });
      const prev = qc.getQueryData<Attachment[]>(["attachments", entityType, entityId]);
      qc.setQueryData<Attachment[]>(["attachments", entityType, entityId], (list) => list?.filter((a) => a.id !== id));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["attachments", entityType, entityId], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Файл удалён"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["attachments", entityType, entityId] }),
  });
}
