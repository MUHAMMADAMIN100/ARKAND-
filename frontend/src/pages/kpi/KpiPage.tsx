import {
  Badge,
  Card,
  CardBody,
  CardHead,
  EmptyState,
  Loading,
  PageHeader,
  StatCard,
} from "@/shared/ui";
import { money, num } from "@/shared/lib/format";
import { useKpi, type KpiPlaceholder } from "@/entities/kpi";
import { ROLE_LABELS } from "@/shared/config/roles";

const ROLE_MAP = ROLE_LABELS as Record<string, string>;

function subjectLabel(p: KpiPlaceholder): string {
  if (p.scope === "role") return ROLE_MAP[p.subject] ?? p.subject;
  if (p.scope === "owner") return p.subject.charAt(0).toUpperCase() + p.subject.slice(1);
  return p.subject;
}

function valueLabel(p: KpiPlaceholder): string {
  if (p.value === null) return "—";
  return `${num(p.value)}${p.unit ? ` ${p.unit}` : ""}`;
}

export function KpiPage() {
  const kpi = useKpi();

  if (kpi.isLoading || !kpi.data) return <Loading />;

  const c = kpi.data.computed;
  const placeholders = kpi.data.placeholders;

  return (
    <div className="stack gap-16">
      <PageHeader
        title="KPI"
        subtitle="Место под метрики закладывается для каждой роли и владельца; часть рассчитывается автоматически из данных системы"
      />

      <div className="ak-grid ak-grid--stats">
        <StatCard label="Всего проектов" value={c.projects_total} tone="brand" />
        <StatCard label="В работе" value={c.projects_in_work} />
        <StatCard label="На согласовании" value={c.projects_on_approval} />
        <StatCard label="Сдано" value={c.projects_done} />
        <StatCard label="Надзор активен" value={c.supervision_active} />
        <StatCard label="Просрочки" value={c.overdue_invoices} tone={c.overdue_invoices > 0 ? "expense" : undefined} />
        <StatCard label="Доход за месяц" value={money(c.income_month)} tone="income" />
      </div>

      <Card>
        <CardHead title="Метрики по ролям и владельцам" />
        <CardBody>
          {placeholders.length === 0 ? (
            <EmptyState title="Метрики ещё не заведены" />
          ) : (
            <div className="stack gap-8">
              {placeholders.map((p) => (
                <div key={p.id} className="ak-info" style={{ padding: "12px 16px" }}>
                  <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <b className="truncate">{subjectLabel(p)}</b>
                    <span className="tiny muted">{p.metric}</span>
                  </div>
                  <div className="row gap-8 wrap right" style={{ justifyContent: "flex-end" }}>
                    <span className="mono nowrap">{valueLabel(p)}</span>
                    {p.auto && <Badge tone="info">авто</Badge>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="small muted" style={{ marginTop: 12 }}>
            Конкретные метрики уточняются на опыте эксплуатации.
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
