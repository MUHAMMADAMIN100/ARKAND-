import { Link, useNavigate } from "react-router-dom";
import {
  Badge,
  Card,
  CardBody,
  CardHead,
  EmptyState,
  Loading,
  PageHeader,
  StatCard,
  Table,
  statusTone,
  type Column,
} from "@/shared/ui";
import { money, formatDate, period } from "@/shared/lib/format";
import { useAuthStore } from "@/entities/session";
import { useKpi } from "@/entities/kpi";
import { useFinanceSummary } from "@/entities/finance";
import { useProjects, type ProjectListItem } from "@/entities/project";
import { useAllInvoices } from "@/entities/supervision";
import { useMeta, labelOf } from "@/entities/meta";

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const kpi = useKpi();
  const summary = useFinanceSummary();
  const projects = useProjects({ status: "in_work" });
  const overdue = useAllInvoices("overdue");
  const meta = useMeta();
  const navigate = useNavigate();

  if (kpi.isLoading) return <Loading />;
  const c = kpi.data?.computed;

  const columns: Column<ProjectListItem>[] = [
    { key: "code", header: "Код", render: (r) => <b>{r.code}</b>, width: 96 },
    { key: "client", header: "Клиент", render: (r) => <span className="truncate">{r.client_name}</span> },
    {
      key: "cat",
      header: "Категория",
      render: (r) => <span className="small muted">{labelOf(meta.data?.categories, r.category)}</span>,
    },
    { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono">{money(r.amount)}</span> },
  ];

  return (
    <div className="stack gap-20">
      <PageHeader
        title={`Здравствуйте, ${user?.full_name?.split(" ")[0] ?? ""}`}
        subtitle="Сводка по проектной компании"
      />

      <div className="ak-grid ak-grid--stats">
        <StatCard label="Проектов в работе" value={c?.projects_in_work ?? 0} tone="brand" />
        <StatCard label="На согласовании" value={c?.projects_on_approval ?? 0} />
        <StatCard label="Сдано" value={c?.projects_done ?? 0} />
        <StatCard label="Надзор активен" value={c?.supervision_active ?? 0} />
        <StatCard
          label="Просрочки надзора"
          value={c?.overdue_invoices ?? 0}
          tone={c && c.overdue_invoices > 0 ? "expense" : undefined}
          sub={c && c.overdue_invoices > 0 ? "требует внимания" : "нет просрочек"}
        />
        <StatCard label="Доход за месяц" value={money(c?.income_month ?? 0)} tone="income" />
      </div>

      {summary.data && (
        <div className="ak-grid ak-grid--stats">
          <StatCard label="Доход всего" value={money(summary.data.income_total)} tone="income" />
          <StatCard label="Расходы" value={money(summary.data.expense_total)} tone="expense" />
          <StatCard label="Прибыль" value={money(summary.data.profit)} tone={summary.data.profit < 0 ? "expense" : undefined} />
          <StatCard label="Дебиторка (договоры)" value={money(summary.data.receivables_contract)} />
          <StatCard label="Дебиторка (надзор)" value={money(summary.data.receivables_supervision)} />
        </div>
      )}

      <div className="ak-grid" style={{ gridTemplateColumns: "1fr", gap: 16 }}>
        <Card>
          <CardHead title="Проекты в работе" actions={<Link to="/projects" className="small" style={{ color: "var(--brand-700)", fontWeight: 700 }}>Все проекты →</Link>} />
          <CardBody flush>
            {projects.isLoading ? (
              <Loading />
            ) : (projects.data ?? []).length === 0 ? (
              <EmptyState title="Нет проектов в работе" />
            ) : (
              <Table
                columns={columns}
                rows={(projects.data ?? []).slice(0, 6)}
                onRowClick={(r) => navigate(`/projects/${r.id}`)}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHead
            title="Просроченные начисления надзора"
            actions={<Link to="/collection" className="small" style={{ color: "var(--brand-700)", fontWeight: 700 }}>Сбор оплат →</Link>}
          />
          <CardBody flush>
            {overdue.isLoading ? (
              <Loading />
            ) : (overdue.data ?? []).length === 0 ? (
              <EmptyState icon="✅" title="Просрочек нет" />
            ) : (
              <div className="stack">
                {(overdue.data ?? []).slice(0, 8).map((inv) => (
                  <div key={inv.id} className="ak-info" style={{ padding: "12px 18px" }}>
                    <span>
                      Объект #{inv.supervision_id} · {period(inv.period_year, inv.period_month)}
                      <span className="small muted"> · до {formatDate(inv.due_date)}</span>
                    </span>
                    <span className="row gap-8">
                      <span className="mono">{money(inv.amount)}</span>
                      <Badge tone={statusTone(inv.status)}>Просрочено</Badge>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
