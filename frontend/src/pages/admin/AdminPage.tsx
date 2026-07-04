import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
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
  Select,
  Table,
  type Column,
  type Option,
} from "@/shared/ui";
import { useUsers, useSaveUser, type UserInput } from "@/entities/refs";
import { ROLE_LABELS } from "@/shared/config/roles";
import { useMeta } from "@/entities/meta";
import type { Role, User } from "@/entities/session";

type UserForm = {
  id?: number;
  full_name: string;
  username: string;
  password: string;
  role: Role;
  position: string;
  phone: string;
  is_active: boolean;
};

const emptyUser: UserForm = {
  full_name: "",
  username: "",
  password: "",
  role: "architect",
  position: "",
  phone: "",
  is_active: true,
};

const ACTIVE_OPTIONS: Option[] = [
  { value: "true", label: "Активен" },
  { value: "false", label: "Заблокирован" },
];

export function AdminPage() {
  const meta = useMeta();
  const users = useUsers();
  const save = useSaveUser();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const roleOptions: Option[] = useMemo(
    () =>
      meta.data?.roles?.length
        ? meta.data.roles.map((r) => ({ value: r.value, label: r.label }))
        : (Object.entries(ROLE_LABELS) as [Role, string][]).map(([value, label]) => ({ value, label })),
    [meta.data],
  );

  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (u: User) => {
    setEditing(u);
    setOpen(true);
  };

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Сотрудник",
      render: (u) => (
        <span className="row gap-8">
          <Avatar name={u.full_name} sm />
          <b className="truncate">{u.full_name}</b>
        </span>
      ),
    },
    { key: "username", header: "Логин", render: (u) => <span className="small muted mono nowrap">{u.username}</span> },
    { key: "role", header: "Роль", render: (u) => <span className="small">{ROLE_LABELS[u.role] ?? u.role}</span> },
    { key: "position", header: "Должность", render: (u) => <span className="small muted">{u.position || "—"}</span> },
    {
      key: "status",
      header: "Статус",
      render: (u) => <Badge tone={u.is_active ? "success" : "neutral"}>{u.is_active ? "Активен" : "Заблокирован"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (u) => (
        <Button size="sm" variant="secondary" onClick={() => openEdit(u)}>
          Изменить
        </Button>
      ),
    },
  ];

  return (
    <div className="stack gap-16">
      <PageHeader
        title="Пользователи"
        subtitle="Управление учётными записями сотрудников"
        actions={
          <Button onClick={openAdd}>
            <Icon name="plus" size={18} /> Добавить пользователя
          </Button>
        }
      />

      <Card>
        <CardBody flush>{users.isLoading ? <Loading /> : <Table columns={columns} rows={users.data ?? []} />}</CardBody>
      </Card>

      <UserModal
        open={open}
        initial={editing}
        roleOptions={roleOptions}
        pending={save.isPending}
        onClose={() => setOpen(false)}
        onSubmit={(payload) => save.mutate(payload, { onSuccess: () => setOpen(false) })}
      />
    </div>
  );
}

function UserModal({
  open,
  initial,
  roleOptions,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: User | null;
  roleOptions: Option[];
  pending: boolean;
  onClose: () => void;
  onSubmit: (payload: UserInput) => void;
}) {
  const [form, setForm] = useState<UserForm>(emptyUser);
  const set = (patch: Partial<UserForm>) => setForm((f) => ({ ...f, ...patch }));
  const isEdit = !!form.id;

  useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            id: initial.id,
            full_name: initial.full_name,
            username: initial.username,
            password: "",
            role: initial.role,
            position: initial.position ?? "",
            phone: initial.phone ?? "",
            is_active: initial.is_active,
          }
        : emptyUser,
    );
  }, [open, initial]);

  const invalid = !form.full_name.trim() || !form.username.trim() || (!isEdit && !form.password.trim());

  const submit = () => {
    if (invalid) return;
    const payload: UserInput = {
      id: form.id,
      full_name: form.full_name.trim(),
      username: form.username.trim(),
      role: form.role,
      position: form.position.trim() || null,
      phone: form.phone.trim() || null,
      is_active: form.is_active,
    };
    if (form.password.trim()) payload.password = form.password.trim();
    onSubmit(payload);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Изменить пользователя" : "Новый пользователь"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={submit} loading={pending} disabled={invalid}>
            Сохранить
          </Button>
        </>
      }
    >
      <div className="ak-form-grid">
        <Field label="ФИО" required>
          <Input value={form.full_name} onChange={(e) => set({ full_name: e.target.value })} placeholder="Фамилия Имя" />
        </Field>
        <Field label="Логин" required>
          <Input value={form.username} onChange={(e) => set({ username: e.target.value })} />
        </Field>
        <Field label={isEdit ? "Новый пароль" : "Пароль"} required={!isEdit} hint={isEdit ? "Оставьте пустым, чтобы не менять" : undefined}>
          <Input type="password" value={form.password} onChange={(e) => set({ password: e.target.value })} />
        </Field>
        <Field label="Роль" required>
          <Select value={form.role} onChange={(e) => set({ role: e.target.value as Role })} options={roleOptions} />
        </Field>
        <Field label="Должность">
          <Input value={form.position} onChange={(e) => set({ position: e.target.value })} />
        </Field>
        <Field label="Телефон">
          <Input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+992 ..." />
        </Field>
        <Field label="Статус">
          <Select value={String(form.is_active)} onChange={(e) => set({ is_active: e.target.value === "true" })} options={ACTIVE_OPTIONS} />
        </Field>
      </div>
    </Modal>
  );
}
