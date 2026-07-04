import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardBody,
  EmptyState,
  Icon,
  Loading,
  PageHeader,
  Select,
  statusTone,
} from "@/shared/ui";
import { formatDate, isOverdue } from "@/shared/lib/format";
import { api, apiError } from "@/shared/api/client";
import { toast } from "@/shared/lib/toast";
import { useMeta, labelOf } from "@/entities/meta";
import { useMyTasks } from "@/entities/task";
import type { Task } from "@/shared/types";

export function MyTasksPage() {
  const tasks = useMyTasks();
  const meta = useMeta();
  const qc = useQueryClient();

  const update = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) =>
      (await api.patch(`/tasks/${id}`, { status })).data as Task,
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ["tasks", "my"] });
      const prev = qc.getQueryData<Task[]>(["tasks", "my"]);
      qc.setQueryData<Task[]>(["tasks", "my"], (list) => list?.map((t) => (t.id === id ? { ...t, status } : t)));
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(["tasks", "my"], ctx?.prev);
      toast.error(apiError(e));
    },
    onSuccess: () => toast.success("Статус обновлён"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["tasks", "my"] }),
  });

  return (
    <div className="stack gap-16">
      <PageHeader title="Мои задачи" subtitle="Задачи, адресованные вам как исполнителю" />
      <Card>
        <CardBody flush>
          {tasks.isLoading ? (
            <Loading />
          ) : (tasks.data ?? []).length === 0 ? (
            <EmptyState icon="✅" title="Нет активных задач" hint="Здесь появятся задачи, назначенные на вас" />
          ) : (
            <div className="stack">
              {(tasks.data ?? []).map((t) => (
                <div key={t.id} className="row gap-12" style={{ padding: "13px 16px", borderBottom: "1px solid var(--border)" }}>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <b className="truncate">{t.title}</b>
                    <div className="tiny muted">
                      <Link to={`/projects/${t.project_id}`} style={{ color: "var(--brand-700)", fontWeight: 600 }}>
                        Проект #{t.project_id}
                      </Link>
                      {t.due_date ? (
                        <span style={{ color: isOverdue(t.due_date) && t.status !== "done" ? "var(--danger)" : undefined }}>
                          {" "}· срок {formatDate(t.due_date)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <Badge tone={statusTone(t.status)}>{labelOf(meta.data?.task_statuses, t.status)}</Badge>
                  <Select
                    value={t.status}
                    onChange={(e) => update.mutate({ id: t.id, status: e.target.value })}
                    options={meta.data?.task_statuses ?? []}
                    style={{ width: 150, height: 34 }}
                  />
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
