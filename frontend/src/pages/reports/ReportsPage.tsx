import { useState } from "react";
import {
  Badge,
  Card,
  CardBody,
  EmptyState,
  Loading,
  PageHeader,
  Table,
  Tabs,
  statusTone,
  type Column,
  type TabItem,
} from "@/shared/ui";
import { money, formatDate } from "@/shared/lib/format";
import { useReport, type ReportKey } from "@/entities/reports";
import { useMeta, labelOf, type Meta } from "@/entities/meta";

type Row = Record<string, any> & { id: number };

const REPORTS: { value: ReportKey; label: string }[] = [
  { value: "projects-in-work", label: "Проекты в работе" },
  { value: "stage-deadlines", label: "Сроки по этапам" },
  { value: "payments-history", label: "История оплат" },
  { value: "revisions", label: "Изменения и доп. работы" },
  { value: "approvals", label: "Согласования" },
  { value: "lost-leads", label: "Несостоявшиеся заявки" },
  { value: "supervision-status", label: "Статус объектов надзора" },
  { value: "supervision-collection", label: "Сбор по надзору" },
  { value: "analytics", label: "Аналитика по городам" },
];

const PAY_STATUS: Record<string, string> = {
  pending: "Ожидает",
  paid: "Оплачено",
  overdue: "Просрочено",
  due: "К оплате",
};

const SUP_STATUS: Record<string, string> = {
  active: "Активен",
  paused: "Пауза",
  finished: "Завершён",
};

function columnsFor(key: ReportKey, meta?: Meta): Column<Row>[] {
  switch (key) {
    case "projects-in-work":
      return [
        { key: "code", header: "Код", render: (r) => <b className="nowrap">{r.code}</b> },
        { key: "client", header: "Клиент", render: (r) => <span className="truncate">{r.client_name}</span> },
        {
          key: "status",
          header: "Статус",
          render: (r) => <Badge tone={statusTone(r.status)}>{labelOf(meta?.project_statuses, r.status)}</Badge>,
        },
        { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap">{money(r.amount)}</span> },
        { key: "deadline", header: "Срок", render: (r) => <span className="small muted nowrap">{formatDate(r.deadline)}</span> },
        { key: "stage", header: "Текущий этап", render: (r) => <span className="small">{r.current_stage?.label ?? "—"}</span> },
      ];
    case "stage-deadlines":
      return [
        { key: "project", header: "Проект", render: (r) => <b className="nowrap">{r.project_code}</b> },
        { key: "stage", header: "Этап", render: (r) => <span className="small">{r.stage}</span> },
        {
          key: "status",
          header: "Статус",
          render: (r) => <Badge tone={statusTone(r.status)}>{labelOf(meta?.stage_statuses, r.status)}</Badge>,
        },
        { key: "due", header: "Срок", render: (r) => <span className="small muted nowrap">{formatDate(r.due_date)}</span> },
      ];
    case "payments-history":
      return [
        { key: "contract", header: "Договор", render: (r) => <b className="nowrap">{r.contract}</b> },
        { key: "client", header: "Клиент", render: (r) => <span className="truncate">{r.client}</span> },
        { key: "order", header: "Платёж", render: (r) => <span className="small nowrap">Платёж {r.order}</span> },
        { key: "percent", header: "Доля", align: "right", render: (r) => <span className="mono nowrap">{r.percent}%</span> },
        { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap">{money(r.amount)}</span> },
        { key: "due", header: "Срок", render: (r) => <span className="small muted nowrap">{formatDate(r.due_date)}</span> },
        {
          key: "status",
          header: "Статус",
          render: (r) => <Badge tone={statusTone(r.status)}>{PAY_STATUS[r.status] ?? r.status}</Badge>,
        },
      ];
    case "revisions":
      return [
        { key: "title", header: "Название", render: (r) => <span className="truncate">{r.title}</span> },
        { key: "type", header: "Тип", render: (r) => <span className="small">{labelOf(meta?.service_types, r.type)}</span> },
        { key: "price", header: "Стоимость", align: "right", render: (r) => <span className="mono nowrap">{money(r.price)}</span> },
        {
          key: "paid",
          header: "Оплата",
          render: (r) => <Badge tone={r.is_paid ? "success" : "neutral"}>{r.is_paid ? "Оплачено" : "Нет"}</Badge>,
        },
        { key: "created", header: "Создано", render: (r) => <span className="small muted nowrap">{formatDate(r.created_at)}</span> },
      ];
    case "approvals":
      return [
        { key: "project", header: "Проект", render: (r) => <b className="nowrap">#{r.project_id}</b> },
        { key: "subject", header: "Предмет", render: (r) => <span className="truncate">{r.subject}</span> },
        { key: "client", header: "Клиент", align: "center", render: (r) => <span>{r.client_approved ? "✓" : "—"}</span> },
        { key: "mgmt", header: "Руководство", align: "center", render: (r) => <span>{r.management_approved ? "✓" : "—"}</span> },
        {
          key: "full",
          header: "Итог",
          render: (r) => <Badge tone={r.fully_approved ? "success" : "warning"}>{r.fully_approved ? "Согласовано" : "В процессе"}</Badge>,
        },
      ];
    case "lost-leads":
      return [
        { key: "client", header: "Клиент", render: (r) => <b className="truncate">{r.client_name}</b> },
        { key: "phone", header: "Телефон", render: (r) => <span className="small muted nowrap">{r.phone}</span> },
        { key: "reason", header: "Причина отказа", render: (r) => <span className="small">{r.reject_reason ?? "—"}</span> },
        { key: "created", header: "Дата", render: (r) => <span className="small muted nowrap">{formatDate(r.created_at)}</span> },
      ];
    case "supervision-status":
      return [
        { key: "code", header: "Код", render: (r) => <b className="nowrap">{r.code}</b> },
        { key: "dev", header: "Застройщик", render: (r) => <span className="truncate">{r.developer_name}</span> },
        { key: "addr", header: "Адрес", render: (r) => <span className="small muted">{r.address}</span> },
        {
          key: "stage",
          header: "Этап стройки",
          render: (r) => <span className="small">{labelOf(meta?.construction_stages, r.current_stage)}</span>,
        },
        {
          key: "status",
          header: "Статус",
          render: (r) => <Badge tone={statusTone(r.status)}>{SUP_STATUS[r.status] ?? r.status}</Badge>,
        },
        { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap">{money(r.amount)}</span> },
      ];
    case "supervision-collection":
      return [
        { key: "dev", header: "Застройщик", render: (r) => <span className="truncate">{r.developer_name}</span> },
        { key: "paid", header: "Оплачено", align: "right", render: (r) => <span className="mono nowrap">{money(r.paid)}</span> },
        { key: "due", header: "К оплате", align: "right", render: (r) => <span className="mono nowrap">{money(r.due)}</span> },
        {
          key: "overdue",
          header: "Просрочено",
          align: "right",
          render: (r) => (
            <span className="mono nowrap" style={Number(r.overdue) > 0 ? { color: "var(--danger)" } : undefined}>
              {money(r.overdue)}
            </span>
          ),
        },
      ];
    case "analytics":
      return [
        { key: "city", header: "Город", render: (r) => <b>{r.city}</b> },
        { key: "projects", header: "Проектов", align: "right", render: (r) => <span className="mono">{r.projects}</span> },
        { key: "amount", header: "Сумма проектов", align: "right", render: (r) => <span className="mono nowrap">{money(r.projects_amount)}</span> },
        { key: "sup", header: "Надзор", align: "right", render: (r) => <span className="mono">{r.supervision}</span> },
      ];
    default:
      return [];
  }
}

function ReportView({ reportKey, meta }: { reportKey: ReportKey; meta?: Meta }) {
  const report = useReport<Record<string, any>>(reportKey);

  if (report.isLoading) return <Loading />;

  const rows: Row[] = (report.data ?? []).map((r, i) => ({ ...r, id: i }));
  if (rows.length === 0) return <EmptyState title="Нет данных" hint="По этому отчёту пока нет записей" />;

  return <Table columns={columnsFor(reportKey, meta)} rows={rows} />;
}

export function ReportsPage() {
  const [active, setActive] = useState<ReportKey>("projects-in-work");
  const meta = useMeta();

  const tabs: TabItem[] = REPORTS;

  return (
    <div className="stack gap-16">
      <PageHeader title="Отчёты руководству" subtitle="Сводные отчёты для владельца и администрации" />

      <Tabs items={tabs} value={active} onChange={(v) => setActive(v as ReportKey)} />

      <Card>
        <CardBody flush>
          <ReportView key={active} reportKey={active} meta={meta.data} />
        </CardBody>
      </Card>
    </div>
  );
}
