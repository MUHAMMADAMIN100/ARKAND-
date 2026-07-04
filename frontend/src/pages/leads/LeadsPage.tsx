import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Field,
  Icon,
  Input,
  Loading,
  Modal,
  PageHeader,
  Segmented,
  Select,
  Table,
  statusTone,
  type Column,
} from "@/shared/ui";
import { formatDate } from "@/shared/lib/format";
import { useCities } from "@/entities/refs";
import { useMeta, labelOf } from "@/entities/meta";
import { useCreateLead, useLeads, type Lead, type LeadInput } from "@/entities/lead";

const emptyForm: LeadInput = {
  client_name: "",
  phone: "",
  email: "",
  city_id: null,
  address: "",
  category: null,
  area: null,
  floors: null,
  comment: "",
};

export function LeadsPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 280);
    return () => clearTimeout(t);
  }, [search]);

  const meta = useMeta();
  const cities = useCities();
  const leads = useLeads({ status: status || undefined, search: debouncedSearch || undefined });
  const create = useCreateLead();

  const statusFilters = useMemo(
    () => [{ value: "", label: "Все" }, ...(meta.data?.lead_statuses ?? [])],
    [meta.data],
  );

  const columns: Column<Lead>[] = [
    { key: "client", header: "Клиент", render: (r) => <b className="truncate">{r.client_name}</b> },
    { key: "phone", header: "Телефон", render: (r) => <span className="small muted nowrap">{r.phone}</span> },
    {
      key: "cat",
      header: "Категория",
      render: (r) => <span className="small">{labelOf(meta.data?.categories, r.category)}</span>,
    },
    {
      key: "status",
      header: "Статус",
      render: (r) => <Badge tone={statusTone(r.status)}>{labelOf(meta.data?.lead_statuses, r.status)}</Badge>,
    },
    { key: "date", header: "Создана", render: (r) => <span className="small muted nowrap">{formatDate(r.created_at)}</span> },
  ];

  return (
    <div className="stack gap-16">
      <PageHeader
        title="Заявки и брифы"
        subtitle="Регистрация клиента на первой встрече (обязательно по закону РТ) — включая несостоявшиеся"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Icon name="plus" size={18} /> Новая заявка
          </Button>
        }
      />

      <div className="row gap-12 wrap">
        <Segmented items={statusFilters} value={status} onChange={setStatus} />
        <div style={{ position: "relative", minWidth: 200, flex: 1, maxWidth: 320 }}>
          <Input placeholder="Поиск по имени или телефону" value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 36 }} />
          <span style={{ position: "absolute", left: 11, top: 10, color: "var(--ink-400)" }}>
            <Icon name="search" size={18} />
          </span>
        </div>
      </div>

      <Card>
        <CardBody flush>
          {leads.isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={columns}
              rows={leads.data ?? []}
              onRowClick={(r) => navigate(`/leads/${r.id}`)}
              empty={<div className="ak-empty"><div className="ak-empty__title">Заявок не найдено</div></div>}
            />
          )}
        </CardBody>
      </Card>

      <LeadCreateModal
        open={open}
        onClose={() => setOpen(false)}
        cities={cities.data ?? []}
        categories={meta.data?.categories ?? []}
        pending={create.isPending}
        onSubmit={(data) =>
          create.mutate(data, {
            onSuccess: () => setOpen(false),
          })
        }
      />
    </div>
  );
}

function LeadCreateModal({
  open,
  onClose,
  cities,
  categories,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  cities: { id: number; name: string }[];
  categories: { value: string; label: string }[];
  pending: boolean;
  onSubmit: (data: LeadInput) => void;
}) {
  const [form, setForm] = useState<LeadInput>(emptyForm);
  const set = (patch: Partial<LeadInput>) => setForm((f) => ({ ...f, ...patch }));

  const submit = () => {
    if (!form.client_name.trim() || !form.phone.trim()) return;
    onSubmit(form);
    setForm(emptyForm);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новая заявка"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} loading={pending} disabled={!form.client_name.trim() || !form.phone.trim()}>
            Создать
          </Button>
        </>
      }
    >
      <div className="stack gap-12">
        <div className="ak-form-grid">
          <Field label="Имя клиента" required>
            <Input value={form.client_name} onChange={(e) => set({ client_name: e.target.value })} placeholder="ФИО или организация" />
          </Field>
          <Field label="Телефон" required>
            <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+992 ..." />
          </Field>
          <Field label="E-mail">
            <Input value={form.email ?? ""} onChange={(e) => set({ email: e.target.value })} />
          </Field>
          <Field label="Город">
            <Select
              value={form.city_id ?? ""}
              onChange={(e) => set({ city_id: e.target.value ? Number(e.target.value) : null })}
              placeholder="—"
              options={cities.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Field>
          <Field label="Категория объекта">
            <Select
              value={form.category ?? ""}
              onChange={(e) => set({ category: e.target.value || null })}
              placeholder="—"
              options={categories}
            />
          </Field>
          <Field label="Адрес объекта">
            <Input value={form.address ?? ""} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          <Field label="Площадь, м²">
            <Input type="number" value={form.area ?? ""} onChange={(e) => set({ area: e.target.value ? Number(e.target.value) : null })} />
          </Field>
          <Field label="Этажность">
            <Input type="number" value={form.floors ?? ""} onChange={(e) => set({ floors: e.target.value ? Number(e.target.value) : null })} />
          </Field>
        </div>
        <Field label="Комментарий">
          <Input value={form.comment ?? ""} onChange={(e) => set({ comment: e.target.value })} placeholder="Что хочет клиент" />
        </Field>
      </div>
    </Modal>
  );
}
