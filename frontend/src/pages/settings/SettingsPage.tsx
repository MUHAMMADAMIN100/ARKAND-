import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHead,
  Field,
  Icon,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  Table,
  Tabs,
  type Column,
  type TabItem,
} from "@/shared/ui";
import { money } from "@/shared/lib/format";
import {
  useSaveSection,
  useSaveSetting,
  useSaveTariff,
  useSections,
  useSettings,
  useTariffs,
  type Section,
  type Setting,
  type Tariff,
} from "@/entities/refs";
import { useMeta, labelOf } from "@/entities/meta";

const TABS: TabItem[] = [
  { value: "params", label: "Параметры" },
  { value: "tariffs", label: "Тарифы" },
  { value: "sections", label: "Разделы" },
];

const ACTIVE_OPTIONS = [
  { value: "true", label: "Активен" },
  { value: "false", label: "Отключён" },
];

export function SettingsPage() {
  const [tab, setTab] = useState("params");

  return (
    <div className="stack gap-16">
      <PageHeader title="Настройки" subtitle="Справочники, тарифы и параметры системы" />

      <Tabs items={TABS} value={tab} onChange={setTab} />

      {tab === "params" && <ParamsTab />}
      {tab === "tariffs" && <TariffsTab />}
      {tab === "sections" && <SectionsTab />}
    </div>
  );
}

/* ------------------------------- Параметры ------------------------------- */

function ParamsTab() {
  const settings = useSettings();

  return (
    <Card>
      <CardBody>
        {settings.isLoading ? (
          <Loading />
        ) : (
          <div className="stack">
            {(settings.data ?? []).map((s) => (
              <SettingRow key={s.key} setting={s} />
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function SettingRow({ setting }: { setting: Setting }) {
  const [value, setValue] = useState(setting.value);
  const save = useSaveSetting();

  useEffect(() => setValue(setting.value), [setting.value]);

  return (
    <div className="ak-info wrap" style={{ alignItems: "center" }}>
      <div className="stack gap-4" style={{ minWidth: 160 }}>
        <span style={{ fontWeight: 600 }}>{setting.description || setting.key}</span>
        <span className="small muted mono">{setting.key}</span>
      </div>
      <div className="row gap-8 wrap">
        <Input value={value} onChange={(e) => setValue(e.target.value)} style={{ maxWidth: 220 }} />
        <Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate({ key: setting.key, value })}>
          Сохранить
        </Button>
      </div>
    </div>
  );
}

/* -------------------------------- Тарифы --------------------------------- */

type TariffForm = {
  id?: number;
  category: string;
  name: string;
  pricing_type: string;
  base_price: number;
  price_per_m2: number;
  floor_coef: number;
  geodesy_price_per_m2: number;
  is_active: boolean;
};

const emptyTariff: TariffForm = {
  category: "",
  name: "",
  pricing_type: "",
  base_price: 0,
  price_per_m2: 0,
  floor_coef: 1,
  geodesy_price_per_m2: 0,
  is_active: true,
};

function TariffsTab() {
  const meta = useMeta();
  const tariffs = useTariffs();
  const save = useSaveTariff();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Tariff | null>(null);

  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (t: Tariff) => {
    setEditing(t);
    setOpen(true);
  };

  const columns: Column<Tariff>[] = [
    { key: "category", header: "Категория", render: (t) => <span className="small">{labelOf(meta.data?.categories, t.category)}</span> },
    { key: "name", header: "Название", render: (t) => <b className="truncate">{t.name}</b> },
    { key: "pricing", header: "Тип расчёта", render: (t) => <span className="small">{labelOf(meta.data?.pricing_types, t.pricing_type)}</span> },
    { key: "base", header: "Базовая", align: "right", render: (t) => <span className="mono nowrap">{money(t.base_price)}</span> },
    { key: "m2", header: "За м²", align: "right", render: (t) => <span className="mono nowrap">{money(t.price_per_m2)}</span> },
    { key: "coef", header: "Коэф. этажей", align: "right", render: (t) => <span className="mono">{t.floor_coef}</span> },
    { key: "geo", header: "Геодезия за м²", align: "right", render: (t) => <span className="mono nowrap">{money(t.geodesy_price_per_m2)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (t) => (
        <Button size="sm" variant="secondary" onClick={() => openEdit(t)}>
          Изменить
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHead title="Тарифы" actions={<Button size="sm" onClick={openAdd}><Icon name="plus" size={16} /> Добавить тариф</Button>} />
      <CardBody flush>
        {tariffs.isLoading ? <Loading /> : <Table columns={columns} rows={tariffs.data ?? []} />}
      </CardBody>

      <TariffModal
        open={open}
        initial={editing}
        categories={meta.data?.categories ?? []}
        pricingTypes={meta.data?.pricing_types ?? []}
        pending={save.isPending}
        onClose={() => setOpen(false)}
        onSubmit={(form) => save.mutate(form, { onSuccess: () => setOpen(false) })}
      />
    </Card>
  );
}

function TariffModal({
  open,
  initial,
  categories,
  pricingTypes,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Tariff | null;
  categories: { value: string; label: string }[];
  pricingTypes: { value: string; label: string }[];
  pending: boolean;
  onClose: () => void;
  onSubmit: (form: TariffForm) => void;
}) {
  const [form, setForm] = useState<TariffForm>(emptyTariff);
  const set = (patch: Partial<TariffForm>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    setForm(initial ? { ...initial } : emptyTariff);
  }, [open, initial]);

  const submit = () => {
    if (!form.name.trim() || !form.category || !form.pricing_type) return;
    onSubmit(form);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={form.id ? "Изменить тариф" : "Новый тариф"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending} disabled={!form.name.trim() || !form.category || !form.pricing_type}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="ak-form-grid">
        <Field label="Категория" required>
          <Select value={form.category} onChange={(e) => set({ category: e.target.value })} placeholder="—" options={categories} />
        </Field>
        <Field label="Название" required>
          <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Тип расчёта" required>
          <Select value={form.pricing_type} onChange={(e) => set({ pricing_type: e.target.value })} placeholder="—" options={pricingTypes} />
        </Field>
        <Field label="Базовая цена">
          <Input type="number" value={form.base_price} onChange={(e) => set({ base_price: Number(e.target.value) })} />
        </Field>
        <Field label="Цена за м²">
          <Input type="number" value={form.price_per_m2} onChange={(e) => set({ price_per_m2: Number(e.target.value) })} />
        </Field>
        <Field label="Коэффициент этажей">
          <Input type="number" step="0.01" value={form.floor_coef} onChange={(e) => set({ floor_coef: Number(e.target.value) })} />
        </Field>
        <Field label="Геодезия за м²">
          <Input type="number" value={form.geodesy_price_per_m2} onChange={(e) => set({ geodesy_price_per_m2: Number(e.target.value) })} />
        </Field>
        <Field label="Статус">
          <Select value={String(form.is_active)} onChange={(e) => set({ is_active: e.target.value === "true" })} options={ACTIVE_OPTIONS} />
        </Field>
      </div>
    </Modal>
  );
}

/* -------------------------------- Разделы -------------------------------- */

type SectionForm = {
  id?: number;
  code: string;
  name: string;
  price: number;
  is_active: boolean;
};

const emptySection: SectionForm = { code: "", name: "", price: 0, is_active: true };

function SectionsTab() {
  const sections = useSections();
  const save = useSaveSection();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Section | null>(null);

  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (s: Section) => {
    setEditing(s);
    setOpen(true);
  };

  const columns: Column<Section>[] = [
    { key: "code", header: "Код", render: (s) => <b className="nowrap">{s.code}</b> },
    { key: "name", header: "Название", render: (s) => <span className="truncate">{s.name}</span> },
    { key: "price", header: "Цена", align: "right", render: (s) => <span className="mono nowrap">{money(s.price)}</span> },
    {
      key: "status",
      header: "Статус",
      render: (s) => <Badge tone={s.is_active ? "success" : "neutral"}>{s.is_active ? "Активен" : "Отключён"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (s) => (
        <Button size="sm" variant="secondary" onClick={() => openEdit(s)}>
          Изменить
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHead title="Разделы проекта" actions={<Button size="sm" onClick={openAdd}><Icon name="plus" size={16} /> Добавить раздел</Button>} />
      <CardBody flush>
        {sections.isLoading ? <Loading /> : <Table columns={columns} rows={sections.data ?? []} />}
      </CardBody>

      <SectionModal
        open={open}
        initial={editing}
        pending={save.isPending}
        onClose={() => setOpen(false)}
        onSubmit={(form) => save.mutate(form, { onSuccess: () => setOpen(false) })}
      />
    </Card>
  );
}

function SectionModal({
  open,
  initial,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Section | null;
  pending: boolean;
  onClose: () => void;
  onSubmit: (form: SectionForm) => void;
}) {
  const [form, setForm] = useState<SectionForm>(emptySection);
  const set = (patch: Partial<SectionForm>) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    if (!open) return;
    setForm(initial ? { ...initial } : emptySection);
  }, [open, initial]);

  const submit = () => {
    if (!form.code.trim() || !form.name.trim()) return;
    onSubmit(form);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={form.id ? "Изменить раздел" : "Новый раздел"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending} disabled={!form.code.trim() || !form.name.trim()}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="ak-form-grid">
        <Field label="Код" required>
          <Input value={form.code} onChange={(e) => set({ code: e.target.value })} placeholder="AR, KJ, ..." />
        </Field>
        <Field label="Название" required>
          <Input value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Цена">
          <Input type="number" value={form.price} onChange={(e) => set({ price: Number(e.target.value) })} />
        </Field>
        <Field label="Статус">
          <Select value={String(form.is_active)} onChange={(e) => set({ is_active: e.target.value === "true" })} options={ACTIVE_OPTIONS} />
        </Field>
      </div>
    </Modal>
  );
}
