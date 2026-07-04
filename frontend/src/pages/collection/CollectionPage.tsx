import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHead,
  Loading,
  PageHeader,
  Segmented,
  Table,
  statusTone,
  type Column,
} from "@/shared/ui";
import { money, formatDate, period } from "@/shared/lib/format";
import { useAllInvoices, usePayInvoice, useRunBilling, type Invoice } from "@/entities/supervision";
import { useReport } from "@/entities/reports";

const STATUS_FILTERS = [
  { value: "", label: "Все" },
  { value: "due", label: "Ожидает" },
  { value: "overdue", label: "Просрочено" },
  { value: "paid", label: "Оплачено" },
];

const INVOICE_STATUS_LABEL: Record<string, string> = {
  due: "Ожидает",
  paid: "Оплачено",
  overdue: "Просрочено",
};

interface CollectionRow {
  supervision_id: number;
  developer_name: string;
  paid: number;
  due: number;
  overdue: number;
}

export function CollectionPage() {
  const [status, setStatus] = useState("");

  const invoices = useAllInvoices(status || undefined);
  const report = useReport<CollectionRow>("supervision-collection");
  const pay = usePayInvoice();
  const billing = useRunBilling();

  const summaryColumns: Column<CollectionRow & { id: number }>[] = [
    { key: "dev", header: "Застройщик", render: (r) => <b className="truncate">{r.developer_name}</b> },
    { key: "paid", header: "Оплачено", align: "right", render: (r) => <span className="mono nowrap">{money(r.paid)}</span> },
    { key: "due", header: "Ожидает", align: "right", render: (r) => <span className="mono nowrap">{money(r.due)}</span> },
    {
      key: "overdue",
      header: "Просрочено",
      align: "right",
      render: (r) => (
        <span className="mono nowrap" style={r.overdue > 0 ? { color: "var(--danger)" } : undefined}>
          {money(r.overdue)}
        </span>
      ),
    },
  ];

  const invoiceColumns: Column<Invoice>[] = [
    { key: "period", header: "Период", render: (r) => <span className="nowrap">{period(r.period_year, r.period_month)}</span> },
    { key: "due", header: "Срок", render: (r) => <span className="small muted nowrap">{formatDate(r.due_date)}</span> },
    { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap">{money(r.amount)}</span> },
    {
      key: "status",
      header: "Статус",
      render: (r) => <Badge tone={statusTone(r.status)}>{INVOICE_STATUS_LABEL[r.status] ?? r.status}</Badge>,
    },
    {
      key: "action",
      header: "",
      align: "right",
      render: (r) =>
        r.status === "paid" ? null : (
          <Button size="sm" variant="secondary" loading={pay.isPending} onClick={() => pay.mutate(r.id)}>
            Отметить оплату
          </Button>
        ),
    },
  ];

  const summaryRows = (report.data ?? []).map((r) => ({ ...r, id: r.supervision_id }));

  return (
    <div className="stack gap-16">
      <PageHeader
        title="Сбор оплат за надзор"
        subtitle="Кто оплатил, кто должен, просрочки (помесячное начисление)"
        actions={
          <Button loading={billing.isPending} onClick={() => billing.mutate()}>
            Начислить за месяц
          </Button>
        }
      />

      <Card>
        <CardHead title="Сводка по объектам" />
        <CardBody flush>
          {report.isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={summaryColumns}
              rows={summaryRows}
              empty={<div className="ak-empty"><div className="ak-empty__title">Нет данных по объектам</div></div>}
            />
          )}
        </CardBody>
      </Card>

      <div className="row gap-12 wrap">
        <Segmented items={STATUS_FILTERS} value={status} onChange={setStatus} />
      </div>

      <Card>
        <CardHead title="Начисления" />
        <CardBody flush>
          {invoices.isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={invoiceColumns}
              rows={invoices.data ?? []}
              empty={<div className="ak-empty"><div className="ak-empty__title">Начислений не найдено</div></div>}
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
