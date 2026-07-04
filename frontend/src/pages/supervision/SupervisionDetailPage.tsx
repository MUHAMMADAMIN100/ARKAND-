import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { money, formatDate, period } from "@/shared/lib/format";
import { fileUrl } from "@/shared/api/client";
import { useMeta, labelOf } from "@/entities/meta";
import { useUsers } from "@/entities/refs";
import {
  useConfirmVisitStage,
  useCreateVisit,
  usePayInvoice,
  useSupervision,
  useUpdateSupervision,
  useUploadPhotos,
  type Visit,
} from "@/entities/supervision";

export function SupervisionDetailPage() {
  const { id } = useParams();
  const supId = Number(id);
  const sup = useSupervision(supId);
  const meta = useMeta();
  const users = useUsers();
  const update = useUpdateSupervision(supId);
  const createVisit = useCreateVisit(supId);
  const payInvoice = usePayInvoice();
  const [visitOpen, setVisitOpen] = useState(false);

  if (sup.isLoading || !sup.data) return <Loading />;
  const s = sup.data;
  const managerName = users.data?.find((u) => u.id === s.manager_id)?.full_name;

  return (
    <div className="stack gap-16">
      <div>
        <Link to="/supervision" className="back-link">
          <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> К объектам надзора
        </Link>
        <div className="row gap-12 wrap">
          <h1 className="page-title">{s.code} · {s.developer_name}</h1>
          <Badge tone={statusTone(s.status)}>{s.status === "active" ? "На надзоре" : s.status === "finished" ? "Завершён" : "Пауза"}</Badge>
        </div>
      </div>

      <div className="detail-grid">
        <Card>
          <CardHead
            title="Обходы объекта"
            actions={<Button size="sm" onClick={() => setVisitOpen(true)}><Icon name="camera" size={16} /> Зафиксировать обход</Button>}
          />
          <CardBody flush>
            {s.visits.length === 0 ? (
              <div className="ak-empty"><div className="ak-empty__title">Обходов пока нет</div><div className="small">Зафиксируйте визит: фото, отчёт, стадия</div></div>
            ) : (
              <div className="stack">
                {s.visits.map((v) => (
                  <VisitCard key={v.id} visit={v} supId={supId} meta={meta.data} />
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        <div className="stack gap-16">
          <Card>
            <CardHead title="Об объекте" />
            <CardBody>
              <InfoRow k="Застройщик" v={s.developer_name} />
              <InfoRow k="Телефон" v={s.developer_phone || "—"} />
              <InfoRow k="Адрес" v={s.address || "—"} />
              <InfoRow k="Надзор / мес" v={<span className="mono">{money(s.supervision_amount)}</span>} />
              <InfoRow k="Обходов / нед" v={s.visit_frequency} />
              <InfoRow k="Менеджер" v={managerName || "—"} />
              {s.project_id && <InfoRow k="Проект" v={<Link to={`/projects/${s.project_id}`} style={{ color: "var(--brand-700)", fontWeight: 600 }}>#{s.project_id} →</Link>} />}
              <div style={{ marginTop: 12 }} className="stack gap-10">
                <Field label="Текущая стадия стройки">
                  <Select value={s.current_stage} onChange={(e) => update.mutate({ current_stage: e.target.value })} options={meta.data?.construction_stages ?? []} />
                </Field>
                <Field label="Статус надзора">
                  <Select
                    value={s.status}
                    onChange={(e) => update.mutate({ status: e.target.value })}
                    options={[{ value: "active", label: "На надзоре" }, { value: "paused", label: "Пауза" }, { value: "finished", label: "Завершён" }]}
                  />
                </Field>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHead title="Начисления (помесячно)" />
            <CardBody flush>
              {s.invoices.length === 0 ? (
                <div className="ak-empty"><div className="ak-empty__title">Начислений нет</div></div>
              ) : (
                <div className="stack">
                  {s.invoices.map((inv) => (
                    <div key={inv.id} className="row gap-10" style={{ padding: "11px 16px", borderBottom: "1px solid var(--border)" }}>
                      <div className="grow">
                        <b className="small">{period(inv.period_year, inv.period_month)}</b>
                        <div className="tiny muted">до {formatDate(inv.due_date)}</div>
                      </div>
                      <span className="mono small nowrap">{money(inv.amount)}</span>
                      {inv.status === "paid" ? (
                        <Badge tone="success" dot>Оплачено</Badge>
                      ) : (
                        <Button size="sm" variant="secondary" loading={payInvoice.isPending} onClick={() => payInvoice.mutate(inv.id)}>
                          {inv.status === "overdue" ? "Погасить" : "Оплата"}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <VisitModal
        open={visitOpen}
        onClose={() => setVisitOpen(false)}
        pending={createVisit.isPending}
        stages={meta.data?.construction_stages ?? []}
        defaultStage={s.current_stage}
        onSubmit={(data) => createVisit.mutate(data, { onSuccess: () => setVisitOpen(false) })}
      />
    </div>
  );
}

function VisitCard({ visit, supId, meta }: { visit: Visit; supId: number; meta: any }) {
  const confirm = useConfirmVisitStage(supId);
  const upload = useUploadPhotos(supId);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border)" }}>
      <div className="row gap-10 wrap" style={{ marginBottom: 8 }}>
        <b>{formatDate(visit.date)}</b>
        {visit.construction_stage && <Badge tone="info">{labelOf(meta?.construction_stages, visit.construction_stage)}</Badge>}
        {visit.manager_name && <span className="tiny muted">{visit.manager_name}</span>}
        <div className="right">
          {visit.stage_confirmed ? (
            <Badge tone="success" dot>Этап подтверждён</Badge>
          ) : (
            <Button size="sm" loading={confirm.isPending} onClick={() => confirm.mutate(visit.id)}>
              <Icon name="check" size={15} /> Подтвердить этап
            </Button>
          )}
        </div>
      </div>

      {visit.report && <div className="small" style={{ marginBottom: 8 }}>{visit.report}</div>}

      <div className="row gap-8 wrap">
        {visit.photos.map((ph, i) => (
          <a key={i} href={fileUrl(ph)} target="_blank" rel="noreferrer">
            <img
              src={fileUrl(ph)}
              alt="фото"
              style={{ width: 78, height: 78, objectFit: "cover", borderRadius: 9, border: "1px solid var(--border)" }}
            />
          </a>
        ))}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            if (e.target.files?.length) upload.mutate({ visitId: visit.id, files: e.target.files });
            e.target.value = "";
          }}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={upload.isPending}
          style={{
            width: 78,
            height: 78,
            borderRadius: 9,
            border: "1px dashed var(--border-strong)",
            color: "var(--ink-400)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 2,
            fontSize: 11,
          }}
        >
          <Icon name="camera" size={20} />
          Фото
        </button>
      </div>
      <div className="tiny muted" style={{ marginTop: 8 }}>
        Подтверждение этапа = «построено по проекту» = условие продолжения стройки застройщиком.
      </div>
    </div>
  );
}

function VisitModal({
  open,
  onClose,
  pending,
  stages,
  defaultStage,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  stages: { value: string; label: string }[];
  defaultStage: string;
  onSubmit: (data: { date?: string; report?: string; construction_stage?: string; stage_confirmed?: boolean }) => void;
}) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [stage, setStage] = useState(defaultStage);
  const [report, setReport] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Фиксация обхода"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button loading={pending} onClick={() => onSubmit({ date, construction_stage: stage, report: report || undefined, stage_confirmed: confirmed })}>
            Сохранить обход
          </Button>
        </>
      }
    >
      <div className="stack gap-12">
        <div className="ak-form-grid">
          <Field label="Дата визита">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Стадия стройки">
            <Select value={stage} onChange={(e) => setStage(e.target.value)} options={stages} />
          </Field>
        </div>
        <Field label="Отчёт по осмотру">
          <Textarea value={report} onChange={(e) => setReport(e.target.value)} placeholder="Комментарий по ходу работ" />
        </Field>
        <label className="row gap-8" style={{ cursor: "pointer" }}>
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span className="small">Подтвердить этап (построено по проекту)</span>
        </label>
        <div className="tiny muted">Фото можно добавить после сохранения обхода.</div>
      </div>
    </Modal>
  );
}
