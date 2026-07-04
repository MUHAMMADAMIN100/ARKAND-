import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  Card,
  CardBody,
  Icon,
  Input,
  Loading,
  PageHeader,
  Segmented,
  Table,
  statusTone,
  type Column,
} from "@/shared/ui";
import { money, formatDate } from "@/shared/lib/format";
import { useMeta, labelOf } from "@/entities/meta";
import { useProjects, type ProjectListItem } from "@/entities/project";

export function ProjectsPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const navigate = useNavigate();
  const meta = useMeta();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const projects = useProjects({ status: status || undefined, search: debouncedSearch || undefined });

  const statusFilters = useMemo(
    () => [{ value: "", label: "Все" }, ...(meta.data?.project_statuses ?? [])],
    [meta.data],
  );

  const columns: Column<ProjectListItem>[] = [
    { key: "code", header: "Код", render: (r) => <b>{r.code}</b>, width: 96 },
    { key: "client", header: "Клиент", render: (r) => <span className="truncate">{r.client_name}</span> },
    { key: "cat", header: "Категория", render: (r) => <span className="small muted">{labelOf(meta.data?.categories, r.category)}</span> },
    { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap">{money(r.amount)}</span> },
    { key: "deadline", header: "Дедлайн", render: (r) => <span className="small muted nowrap">{formatDate(r.deadline)}</span> },
    { key: "status", header: "Статус", render: (r) => <Badge tone={statusTone(r.status)}>{labelOf(meta.data?.project_statuses, r.status)}</Badge> },
  ];

  return (
    <div className="stack gap-16">
      <PageHeader title="Проекты" subtitle="Проектирование от запуска по договору до сдачи" />

      <div className="row gap-12 wrap">
        <Segmented items={statusFilters} value={status} onChange={setStatus} />
        <div style={{ position: "relative", minWidth: 200, flex: 1, maxWidth: 320 }}>
          <Input placeholder="Поиск по клиенту или коду" value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 36 }} />
          <span style={{ position: "absolute", left: 11, top: 10, color: "var(--ink-400)" }}>
            <Icon name="search" size={18} />
          </span>
        </div>
      </div>

      <Card>
        <CardBody flush>
          {projects.isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={columns}
              rows={projects.data ?? []}
              onRowClick={(r) => navigate(`/projects/${r.id}`)}
              empty={<div className="ak-empty"><div className="ak-empty__title">Проектов не найдено</div></div>}
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
