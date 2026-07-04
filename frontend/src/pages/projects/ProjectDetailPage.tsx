import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fileUrl } from "@/shared/api/client";
import { useAttachments, useDeleteAttachment, useUploadAttachments } from "@/entities/attachment";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHead,
  Field,
  Icon,
  InfoRow,
  Input,
  Loading,
  Modal,
  Select,
  Textarea,
  statusTone,
} from "@/shared/ui";
import { money, formatDate } from "@/shared/lib/format";
import { useMeta, labelOf } from "@/entities/meta";
import { useUsers } from "@/entities/refs";
import { EXECUTOR_ROLES, ROLE_LABELS } from "@/shared/config/roles";
import {
  useCompleteStage,
  useProject,
  useToSupervision,
  useUpdateProject,
  useUpdateStage,
  type Stage,
} from "@/entities/project";
import { useCreateTask, useDeleteTask, useTasks, useUpdateTask } from "@/entities/task";
import { useActApproval, useApprovals, useCreateApproval } from "@/entities/approval";
import {
  geodesyPrice,
  useAdditional,
  useCreateAdditional,
  useDeleteAdditional,
  useUpdateAdditional,
} from "@/entities/additional";
import type { User } from "@/entities/session";

export function ProjectDetailPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const project = useProject(projectId);
  const meta = useMeta();
  const users = useUsers();
  const updateProject = useUpdateProject();
  const [supOpen, setSupOpen] = useState(false);

  if (project.isLoading || !project.data) return <Loading />;
  const p = project.data;
  const userMap = new Map((users.data ?? []).map((u) => [u.id, u]));

  return (
    <div className="stack gap-16">
      <div>
        <Link to="/projects" className="back-link">
          <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> К проектам
        </Link>
        <div className="row gap-12 wrap">
          <h1 className="page-title">
            {p.code} · {p.client_name}
          </h1>
          <Badge tone={statusTone(p.status)}>{labelOf(meta.data?.project_statuses, p.status)}</Badge>
          <div className="right">
            <Button variant="secondary" onClick={() => setSupOpen(true)}>
              <Icon name="supervision" size={17} /> На авторский надзор
            </Button>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="stack gap-16">
          <StagesCard projectId={projectId} stages={p.stages} meta={meta.data} />
          <TasksCard projectId={projectId} users={users.data ?? []} userMap={userMap} meta={meta.data} stages={p.stages} />
          <ApprovalsCard projectId={projectId} />
          <AdditionalCard projectId={projectId} category={p.category} userMap={userMap} meta={meta.data} />
          <DocumentsCard projectId={projectId} />
        </div>

        <Card>
          <CardHead title="О проекте" />
          <CardBody>
            <InfoRow k="Клиент" v={p.client_name} />
            <InfoRow k="Телефон" v={p.client_phone || "—"} />
            <InfoRow k="Категория" v={labelOf(meta.data?.categories, p.category)} />
            <InfoRow k="Сумма проекта" v={<span className="mono">{money(p.amount)}</span>} />
            <InfoRow k="Адрес" v={p.address || "—"} />
            <div style={{ marginTop: 12 }} className="stack gap-10">
              <Field label="Общий дедлайн">
                <Input
                  type="date"
                  defaultValue={p.deadline ?? ""}
                  onBlur={(e) => e.target.value !== (p.deadline ?? "") && updateProject.mutate({ id: projectId, data: { deadline: e.target.value || null } })}
                />
              </Field>
              <Field label="Руководитель проекта">
                <Select
                  value={p.chief_id ?? ""}
                  onChange={(e) => updateProject.mutate({ id: projectId, data: { chief_id: e.target.value ? Number(e.target.value) : null } })}
                  placeholder="—"
                  options={(users.data ?? [])
                    .filter((u) => ["chief_architect", "owner", "admin"].includes(u.role))
                    .map((u) => ({ value: u.id, label: u.full_name }))}
                />
              </Field>
            </div>
          </CardBody>
        </Card>
      </div>

      <ToSupervisionModal open={supOpen} onClose={() => setSupOpen(false)} projectId={projectId} onDone={() => setSupOpen(false)} />
    </div>
  );
}

/* ===== Этапы ===== */
function StagesCard({ projectId, stages, meta }: { projectId: number; stages: Stage[]; meta: any }) {
  const complete = useCompleteStage(projectId);
  const updateStage = useUpdateStage(projectId);
  const ordered = [...stages].sort((a, b) => a.order - b.order);

  return (
    <Card>
      <CardHead title="Этапы проекта" actions={<span className="small muted">архитектор → параллельно остальные</span>} />
      <CardBody className="stack gap-8">
        {ordered.map((s) => {
          const active = s.status === "in_work" || s.status === "on_approval";
          return (
            <div
              key={s.id}
              className="row gap-12 wrap"
              style={{
                padding: "11px 13px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-sm)",
                background: s.status === "done" ? "var(--success-bg)" : s.status === "locked" ? "var(--ink-050)" : "var(--surface)",
                opacity: s.status === "locked" ? 0.7 : 1,
              }}
            >
              <div style={{ width: 24, textAlign: "center", flexShrink: 0 }}>
                {s.status === "done" ? (
                  <Icon name="check" size={18} className="" />
                ) : s.status === "locked" ? (
                  <Icon name="lock" size={15} />
                ) : (
                  <span className="mono small">{s.order + 1}</span>
                )}
              </div>
              <div className="grow" style={{ minWidth: 120 }}>
                <b>{labelOf(meta?.stage_types, s.type)}</b>
                <div className="tiny muted">
                  {s.type === "sketch" ? "требует согласования эскиза (заказчик + руководство)" : s.due_date ? `срок: ${formatDate(s.due_date)}` : "срок не задан"}
                </div>
              </div>
              <Badge tone={statusTone(s.status)}>{labelOf(meta?.stage_statuses, s.status)}</Badge>
              {active && (
                <Button size="sm" loading={complete.isPending} onClick={() => complete.mutate(s.id)}>
                  Завершить
                </Button>
              )}
              {active && (
                <input
                  type="date"
                  className="ak-control ak-btn--sm"
                  style={{ width: "100%", maxWidth: 160, height: 32 }}
                  defaultValue={s.due_date ?? ""}
                  onBlur={(e) => e.target.value !== (s.due_date ?? "") && updateStage.mutate({ stageId: s.id, data: { due_date: e.target.value || null } })}
                />
              )}
            </div>
          );
        })}
      </CardBody>
    </Card>
  );
}

/* ===== Задачи ===== */
function TasksCard({
  projectId,
  users,
  userMap,
  meta,
  stages,
}: {
  projectId: number;
  users: User[];
  userMap: Map<number, User>;
  meta: any;
  stages: Stage[];
}) {
  const tasks = useTasks(projectId);
  const create = useCreateTask(projectId);
  const update = useUpdateTask(projectId);
  const del = useDeleteTask(projectId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", assignee_id: "", stage_id: "", due_date: "" });

  const executors = users.filter((u) => EXECUTOR_ROLES.includes(u.role));

  const submit = () => {
    if (!form.title.trim()) return;
    const assignee = form.assignee_id ? userMap.get(Number(form.assignee_id)) : undefined;
    create.mutate(
      {
        project_id: projectId,
        title: form.title,
        description: form.description || null,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
        assignee_role: assignee?.role ?? null,
        stage_id: form.stage_id ? Number(form.stage_id) : null,
        due_date: form.due_date || null,
      },
      { onSuccess: () => { setOpen(false); setForm({ title: "", description: "", assignee_id: "", stage_id: "", due_date: "" }); } },
    );
  };

  return (
    <Card>
      <CardHead
        title="Задачи исполнителям"
        actions={<Button size="sm" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> Задача</Button>}
      />
      <CardBody flush>
        {tasks.isLoading ? (
          <Loading />
        ) : (tasks.data ?? []).length === 0 ? (
          <div className="ak-empty"><div className="ak-empty__title">Задач пока нет</div><div className="small">Гл. архитектор распределяет задачи исполнителям</div></div>
        ) : (
          <div className="stack">
            {(tasks.data ?? []).map((t) => (
              <div key={t.id} className="row gap-12" style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <b className="truncate">{t.title}</b>
                  <div className="tiny muted">
                    {t.assignee_id ? userMap.get(t.assignee_id)?.full_name : "не назначен"}
                    {t.assignee_role ? ` · ${ROLE_LABELS[t.assignee_role as User["role"]] ?? t.assignee_role}` : ""}
                    {t.due_date ? ` · до ${formatDate(t.due_date)}` : ""}
                  </div>
                </div>
                <Select
                  value={t.status}
                  onChange={(e) => update.mutate({ id: t.id, data: { status: e.target.value } })}
                  options={meta?.task_statuses ?? []}
                  style={{ width: 150, height: 34 }}
                />
                <button className="ak-close" title="Удалить" onClick={() => del.mutate(t.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </CardBody>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Новая задача"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Отмена</Button>
            <Button onClick={submit} loading={create.isPending} disabled={!form.title.trim()}>Создать</Button>
          </>
        }
      >
        <div className="stack gap-12">
          <Field label="Что нужно сделать" required>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="ak-form-grid">
            <Field label="Исполнитель" hint="Задача уходит точно ответственному">
              <Select
                value={form.assignee_id}
                onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}
                placeholder="—"
                options={executors.map((u) => ({ value: u.id, label: `${u.full_name} · ${ROLE_LABELS[u.role]}` }))}
              />
            </Field>
            <Field label="Этап">
              <Select
                value={form.stage_id}
                onChange={(e) => setForm({ ...form, stage_id: e.target.value })}
                placeholder="—"
                options={[...stages].sort((a, b) => a.order - b.order).map((s) => ({ value: s.id, label: labelOf(meta?.stage_types, s.type) }))}
              />
            </Field>
          </div>
          <Field label="Срок">
            <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </Field>
          <Field label="Описание">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </Card>
  );
}

/* ===== Согласование ===== */
function ApprovalsCard({ projectId }: { projectId: number }) {
  const approvals = useApprovals(projectId);
  const create = useCreateApproval(projectId);
  const act = useActApproval(projectId);

  return (
    <Card>
      <CardHead
        title="Согласование эскиза"
        actions={<Button size="sm" variant="secondary" onClick={() => create.mutate("Финальный эскиз")} loading={create.isPending}>Отправить на согласование</Button>}
      />
      <CardBody className="stack gap-10">
        {(approvals.data ?? []).length === 0 ? (
          <div className="muted small">Согласований нет. Эскиз утверждается двумя сторонами: заказчик + руководство. Переход к следующему этапу — только после обоих подтверждений.</div>
        ) : (
          (approvals.data ?? []).map((a) => (
            <div key={a.id} style={{ padding: "12px 14px", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
              <div className="row gap-8" style={{ marginBottom: 10 }}>
                <b>{a.subject}</b>
                {a.fully_approved && <Badge tone="success" dot>Согласовано</Badge>}
              </div>
              <div className="row gap-12 wrap">
                <ApprovalSide
                  label="Заказчик"
                  approved={a.client_approved}
                  onToggle={(v) => act.mutate({ id: a.id, side: "client", approved: v })}
                />
                <ApprovalSide
                  label="Руководство"
                  approved={a.management_approved}
                  onToggle={(v) => act.mutate({ id: a.id, side: "management", approved: v })}
                />
              </div>
            </div>
          ))
        )}
      </CardBody>
    </Card>
  );
}

function ApprovalSide({ label, approved, onToggle }: { label: string; approved: boolean; onToggle: (v: boolean) => void }) {
  return (
    <div className="row gap-8" style={{ padding: "8px 12px", background: "var(--ink-050)", borderRadius: "var(--radius-sm)" }}>
      <span className="small" style={{ fontWeight: 600 }}>{label}</span>
      {approved ? (
        <>
          <Badge tone="success" dot>Согласовал</Badge>
          <button className="ak-close" title="Отменить" onClick={() => onToggle(false)}><Icon name="x" size={14} /></button>
        </>
      ) : (
        <Button size="sm" onClick={() => onToggle(true)}>Подтвердить</Button>
      )}
    </div>
  );
}

/* ===== Доп. услуги ===== */
function AdditionalCard({ projectId, category, userMap, meta }: { projectId: number; category: string; userMap: Map<number, User>; meta: any }) {
  const list = useAdditional(projectId);
  const create = useCreateAdditional(projectId);
  const update = useUpdateAdditional(projectId);
  const del = useDeleteAdditional(projectId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: "revision", title: "", price: "", area: "", description: "" });

  useEffect(() => {
    if (form.type === "geodesy" && form.area) {
      geodesyPrice(category, Number(form.area)).then((price) => setForm((f) => ({ ...f, price: String(price) }))).catch(() => {});
    }
  }, [form.type, form.area, category]);

  const submit = () => {
    if (!form.title.trim()) return;
    create.mutate(
      {
        type: form.type,
        title: form.title,
        description: form.description || null,
        price: form.price ? Number(form.price) : null,
        area: form.area ? Number(form.area) : null,
      },
      { onSuccess: () => { setOpen(false); setForm({ type: "revision", title: "", price: "", area: "", description: "" }); } },
    );
  };

  return (
    <Card>
      <CardHead
        title="Доп. услуги и доработки"
        actions={<Button size="sm" onClick={() => setOpen(true)}><Icon name="plus" size={15} /> Добавить</Button>}
      />
      <CardBody flush>
        {(list.data ?? []).length === 0 ? (
          <div className="ak-empty"><div className="ak-empty__title">Нет доп. услуг</div><div className="small">Геодезия и платные доработки после согласования — отдельно от основной стоимости</div></div>
        ) : (
          <div className="stack">
            {(list.data ?? []).map((s) => (
              <div key={s.id} className="row gap-12 wrap" style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
                <div className="grow" style={{ minWidth: 0 }}>
                  <b className="truncate">{s.title}</b>
                  <div className="tiny muted">
                    {labelOf(meta?.service_types, s.type)}
                    {s.performer_id ? ` · ${userMap.get(s.performer_id)?.full_name ?? ""}` : ""}
                  </div>
                </div>
                <span className="mono nowrap">{money(s.price)}</span>
                {s.is_paid ? (
                  <Badge tone="success" dot>Оплачено</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: s.id, data: { is_paid: true } })}>Отметить оплату</Button>
                )}
                <button className="ak-close" title="Удалить" onClick={() => del.mutate(s.id)}><Icon name="trash" size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </CardBody>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Доп. услуга / доработка"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Отмена</Button>
            <Button onClick={submit} loading={create.isPending} disabled={!form.title.trim()}>Добавить</Button>
          </>
        }
      >
        <div className="stack gap-12">
          <div className="ak-form-grid">
            <Field label="Тип">
              <Select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                options={meta?.service_types ?? []}
              />
            </Field>
            {form.type === "geodesy" && (
              <Field label="Площадь, м²" hint="Стоимость считается автоматически">
                <Input type="number" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
              </Field>
            )}
          </div>
          <Field label="Наименование" required>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={form.type === "geodesy" ? "Геодезия и топосъёмка" : "Что доработать"} />
          </Field>
          <Field label="Стоимость, сом">
            <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </Field>
          <Field label="Описание / причина изменения">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </Card>
  );
}

/* ===== Документы и чертежи (ПРО-05) ===== */
function DocumentsCard({ projectId }: { projectId: number }) {
  const list = useAttachments("project", projectId);
  const upload = useUploadAttachments("project", projectId);
  const del = useDeleteAttachment("project", projectId);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <Card>
      <CardHead
        title="Документы и чертежи"
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              multiple
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.length) upload.mutate(e.target.files);
                e.target.value = "";
              }}
            />
            <Button size="sm" onClick={() => fileRef.current?.click()} loading={upload.isPending}>
              <Icon name="upload" size={15} /> Загрузить
            </Button>
          </>
        }
      />
      <CardBody flush>
        {(list.data ?? []).length === 0 ? (
          <div className="ak-empty">
            <div className="ak-empty__title">Файлов нет</div>
            <div className="small">Чертежи, документы и результаты проекта хранятся здесь</div>
          </div>
        ) : (
          <div className="stack">
            {(list.data ?? []).map((a) => (
              <div key={a.id} className="row gap-12" style={{ padding: "11px 16px", borderBottom: "1px solid var(--border)" }}>
                <Icon name="document" size={18} />
                <a
                  href={fileUrl(a.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="grow truncate"
                  style={{ minWidth: 0, color: "var(--ink-900)", fontWeight: 600 }}
                >
                  {a.filename}
                </a>
                {a.size != null && <span className="tiny muted nowrap">{Math.max(1, Math.round(a.size / 1024))} КБ</span>}
                <button className="ak-close" title="Удалить" onClick={() => del.mutate(a.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/* ===== Перевод на надзор ===== */
function ToSupervisionModal({ open, onClose, projectId, onDone }: { open: boolean; onClose: () => void; projectId: number; onDone: () => void }) {
  const toSup = useToSupervision(projectId);
  const navigate = useNavigate();
  const [amount, setAmount] = useState("");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Перевод на авторский надзор"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button
            loading={toSup.isPending}
            onClick={() =>
              toSup.mutate(Number(amount) || 0, {
                onSuccess: () => { onDone(); navigate("/supervision"); },
              })
            }
          >
            Перевести
          </Button>
        </>
      }
    >
      <div className="stack gap-12">
        <div className="muted small">Проданный эскиз переходит в объект авторского надзора; проект автоматически прикрепляется к застройщику.</div>
        <Field label="Сумма надзора в месяц, сом" hint="Индивидуально по объекту (больше проект — больше платёж)">
          <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
