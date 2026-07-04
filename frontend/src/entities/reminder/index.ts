import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";

export interface Reminder {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  due_at: string | null;
  target_user_id: number | null;
  entity_type: string | null;
  entity_id: number | null;
  is_read: boolean;
  created_at: string | null;
}

export function useMyReminders() {
  return useQuery({
    queryKey: ["reminders", "my"],
    queryFn: async () => (await api.get("/reminders/my")).data as Reminder[],
    refetchInterval: 120_000,
  });
}

export function useMarkReminderRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await api.post(`/reminders/${id}/read`)).data as Reminder,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["reminders", "my"] });
      const prev = qc.getQueryData<Reminder[]>(["reminders", "my"]);
      qc.setQueryData<Reminder[]>(["reminders", "my"], (list) =>
        list?.map((r) => (r.id === id ? { ...r, is_read: true } : r)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["reminders", "my"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["reminders", "my"] }),
  });
}

export function useMarkAllRemindersRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post("/reminders/read-all")).data,
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["reminders", "my"] });
      const prev = qc.getQueryData<Reminder[]>(["reminders", "my"]);
      qc.setQueryData<Reminder[]>(["reminders", "my"], (list) => list?.map((r) => ({ ...r, is_read: true })));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["reminders", "my"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["reminders", "my"] }),
  });
}
