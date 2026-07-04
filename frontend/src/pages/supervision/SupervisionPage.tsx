import { useMemo, useRef, useState } from "react";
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
import { money } from "@/shared/lib/format";
import { useCities, useUsers } from "@/entities/refs";
import { useMeta, labelOf } from "@/entities/meta";
import {
  useCreateSupervision,
  useImportSupervision,
  useSupervisionList,
  type SupervisionListItem,
} from "@/entities/supervision";

export function SupervisionPage() {
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const meta = useMeta();
  const cities = useCities();
  const users = useUsers();
  const list = useSupervisionList({ status: status || undefined });
  const create = useCreateSupervision();
  const importObjects = useImportSupervision();

  const statusFilters = useMemo(
    () => [
      { value: "", label: "Все" },
      { value: "active", label: "На надзоре" },
      { value: "finished", label: "Завершён" },
      { value: "paused", label: "Пауза" },
    ],
    [],
  );

  const columns: Column<SupervisionListItem>[] = [
    { key: "code", header: "Код", render: (r) => <b>{r.code}</b>, width: 92 },
    { key: "dev", header: "Застройщик", render: (r) => <span className="truncate">{r.developer_name}</span> },
    { key: "addr", header: "Адрес", render: (r) => <span className="small muted truncate">{r.address || "—"}</span> },
    { key: "stage", header: "Стадия", render: (r) => <Badge tone="info">{labelOf(meta.data?.construction_stages, r.current_stage)}</Badge> },
    { key: "amount", header: "Надзор/мес", align: "right", render: (r) => <span className="mono nowrap">{money(r.supervision_amount)}</span> },
    { key: "status", header: "Статус", render: (r) => <Badge tone={statusTone(r.status)}>{r.status === "active" ? "На надзоре" : r.status === "finished" ? "Завершён" : "Пауза"}</Badge> },
  ];

  const surveyManagers = (users.data ?? []).filter((u) => ["survey_manager", "chief_architect"].includes(u.role));

  return (
    <div className="stack gap-16">
      <PageHeader
        title="Авторский надзор"
        subtitle="Контроль строек по проекту и сбор оплат (~47 объектов)"
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xlsm,.csv"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importObjects.mutate(f);
                e.target.value = "";
              }}
            />
            <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={importObjects.isPending}>
              <Icon name="upload" size={17} /> Импорт из файла
            </Button>
            <Button onClick={() => setOpen(true)}>
              <Icon name="plus" size={17} /> Новый объект
            </Button>
          </>
        }
      />

      <Segmented items={statusFilters} value={status} onChange={setStatus} />

      <Card>
        <CardBody flush>
          {list.isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={columns}
              rows={list.data ?? []}
              onRowClick={(r) => navigate(`/supervision/${r.id}`)}
              empty={<div className="ak-empty"><div className="ak-empty__title">Объектов надзора нет</div><div className="small">Импортируйте файл или добавьте объект</div></div>}
            />
          )}
        </CardBody>
      </Card>

      <CreateModal
        open={open}
        onClose={() => setOpen(false)}
        pending={create.isPending}
        cities={cities.data ?? []}
        stages={meta.data?.construction_stages ?? []}
        managers={surveyManagers.map((u) => ({ value: u.id, label: u.full_name }))}
        onSubmit={(data) => create.mutate(data, { onSuccess: () => setOpen(false) })}
      />
    </div>
  );
}

function CreateModal({
  open,
  onClose,
  pending,
  cities,
  stages,
  managers,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  cities: { id: number; name: string }[];
  stages: { value: string; label: string }[];
  managers: { value: number; label: string }[];
  onSubmit: (data: any) => void;
}) {
  const [form, setForm] = useState({
    developer_name: "",
    developer_phone: "",
    city_id: "",
    address: "",
    supervision_amount: "",
    visit_frequency: "1",
    current_stage: "foundation",
    manager_id: "",
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = () => {
    if (!form.developer_name.trim()) return;
    onSubmit({
      developer_name: form.developer_name,
      developer_phone: form.developer_phone || null,
      city_id: form.city_id ? Number(form.city_id) : null,
      address: form.address || null,
      supervision_amount: Number(form.supervision_amount) || 0,
      visit_frequency: Number(form.visit_frequency) || 1,
      current_stage: form.current_stage,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новый объект надзора"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} loading={pending} disabled={!form.developer_name.trim()}>Создать</Button>
        </>
      }
    >
      <div className="stack gap-12">
        <div className="ak-form-grid">
          <Field label="Застройщик" required>
            <Input value={form.developer_name} onChange={(e) => set({ developer_name: e.target.value })} />
          </Field>
          <Field label="Телефон">
            <Input value={form.developer_phone} onChange={(e) => set({ developer_phone: e.target.value })} />
          </Field>
          <Field label="Город">
            <Select value={form.city_id} onChange={(e) => set({ city_id: e.target.value })} placeholder="—" options={cities.map((c) => ({ value: c.id, label: c.name }))} />
          </Field>
          <Field label="Адрес">
            <Input value={form.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
          <Field label="Сумма надзора / мес, сом">
            <Input type="number" value={form.supervision_amount} onChange={(e) => set({ supervision_amount: e.target.value })} />
          </Field>
          <Field label="Обходов в неделю" hint="1–3 по темпу стройки">
            <Select value={form.visit_frequency} onChange={(e) => set({ visit_frequency: e.target.value })} options={[{ value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }]} />
          </Field>
          <Field label="Стадия стройки">
            <Select value={form.current_stage} onChange={(e) => set({ current_stage: e.target.value })} options={stages} />
          </Field>
          <Field label="Менеджер обхода">
            <Select value={form.manager_id} onChange={(e) => set({ manager_id: e.target.value })} placeholder="—" options={managers} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}
