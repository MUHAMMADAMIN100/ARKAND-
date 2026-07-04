import { useState } from "react";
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
  StatCard,
  Table,
  Tabs,
  statusTone,
  type Column,
  type Option,
  type TabItem,
} from "@/shared/ui";
import { money, formatDate } from "@/shared/lib/format";
import {
  useFinanceSummary,
  usePayments,
  useCreatePayment,
  useExpenses,
  useCreateExpense,
  useVoteExpense,
  type Payment,
} from "@/entities/finance";
import { useAuthStore } from "@/entities/session";

const KIND_LABEL: Record<string, string> = {
  contract: "Договор",
  additional: "Доп. услуги",
  supervision: "Надзор",
};

const METHOD_LABEL: Record<string, string> = {
  cash: "Наличные",
  transfer: "Перевод",
};

const EXPENSE_STATUS_LABEL: Record<string, string> = {
  approved_auto: "Проведён",
  approved: "Согласован",
  pending: "На согласовании",
  rejected: "Отклонён",
};

const KIND_OPTIONS: Option[] = [
  { value: "contract", label: "Договор" },
  { value: "additional", label: "Доп. услуги" },
  { value: "supervision", label: "Надзор" },
];

const METHOD_OPTIONS: Option[] = [
  { value: "cash", label: "Наличные" },
  { value: "transfer", label: "Перевод" },
];

const TABS: TabItem[] = [
  { value: "payments", label: "Поступления" },
  { value: "expenses", label: "Расходы" },
];

export function FinancePage() {
  const [tab, setTab] = useState("payments");
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);

  const user = useAuthStore((s) => s.user);
  const summary = useFinanceSummary();
  const payments = usePayments();
  const expenses = useExpenses();
  const createPayment = useCreatePayment();
  const createExpense = useCreateExpense();
  const vote = useVoteExpense();

  const isOwner = user?.role === "owner";

  const paymentColumns: Column<Payment>[] = [
    { key: "date", header: "Дата", render: (r) => <span className="small muted nowrap">{formatDate(r.paid_on)}</span> },
    { key: "kind", header: "Тип", render: (r) => <span className="small">{KIND_LABEL[r.kind] ?? r.kind}</span> },
    { key: "method", header: "Способ", render: (r) => <span className="small muted">{METHOD_LABEL[r.method] ?? r.method}</span> },
    { key: "amount", header: "Сумма", align: "right", render: (r) => <span className="mono nowrap" style={{ color: "var(--income)", fontWeight: 600 }}>+{money(r.amount)}</span> },
    { key: "comment", header: "Комментарий", render: (r) => <span className="small muted">{r.comment || "—"}</span> },
  ];

  return (
    <div className="stack gap-16">
      <PageHeader title="Финансы проекта" subtitle="Поступления, расходы и согласование крупных расходов" />

      {summary.isLoading || !summary.data ? (
        <Loading />
      ) : (
        <div className="ak-grid ak-grid--stats">
          <StatCard label="Доход всего" value={money(summary.data.income_total)} tone="income" />
          <StatCard label="По договорам" value={money(summary.data.income_contract)} tone="income" />
          <StatCard label="Доп. услуги" value={money(summary.data.income_additional)} tone="income" />
          <StatCard label="Надзор" value={money(summary.data.income_supervision)} tone="income" />
          <StatCard label="Расходы" value={money(summary.data.expense_total)} tone="expense" />
          <StatCard label="Прибыль" value={money(summary.data.profit)} tone={summary.data.profit < 0 ? "expense" : undefined} />
          <StatCard label="Дебиторка договоры" value={money(summary.data.receivables_contract)} />
          <StatCard label="Дебиторка надзор" value={money(summary.data.receivables_supervision)} />
        </div>
      )}

      <Tabs items={TABS} value={tab} onChange={setTab} />

      {tab === "payments" ? (
        <Card>
          <CardHead
            title="Поступления"
            actions={
              <Button size="sm" onClick={() => setPayOpen(true)}>
                <Icon name="plus" size={16} /> Добавить поступление
              </Button>
            }
          />
          <CardBody flush>
            {payments.isLoading ? (
              <Loading />
            ) : (
              <Table
                columns={paymentColumns}
                rows={payments.data ?? []}
                empty={<div className="ak-empty"><div className="ak-empty__title">Поступлений пока нет</div></div>}
              />
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHead
            title="Расходы"
            actions={
              <Button size="sm" onClick={() => setExpOpen(true)}>
                <Icon name="plus" size={16} /> Добавить расход
              </Button>
            }
          />
          <CardBody>
            <div className="small muted" style={{ marginBottom: 12 }}>
              Крупные расходы (≥ порога) автоматически уходят на согласование владельцам.
            </div>
            {expenses.isLoading ? (
              <Loading />
            ) : (expenses.data ?? []).length === 0 ? (
              <div className="ak-empty"><div className="ak-empty__title">Расходов пока нет</div></div>
            ) : (
              <div className="stack gap-8">
                {(expenses.data ?? []).map((e) => (
                  <div key={e.id} className="ak-info" style={{ padding: "12px 16px" }}>
                    <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                      <b className="truncate">{e.title}</b>
                      <span className="tiny muted">{e.category || "Без категории"} · {METHOD_LABEL[e.method] ?? e.method}</span>
                    </div>
                    <div className="row gap-12 wrap right" style={{ justifyContent: "flex-end" }}>
                      <span className="mono nowrap" style={{ color: "var(--expense)", fontWeight: 600 }}>−{money(e.amount)}</span>
                      <Badge tone={statusTone(e.status)}>{EXPENSE_STATUS_LABEL[e.status] ?? e.status}</Badge>
                      {isOwner && e.status === "pending" && (
                        <span className="row gap-8">
                          <Button size="sm" loading={vote.isPending} onClick={() => vote.mutate({ id: e.id, approve: true })}>
                            Добро
                          </Button>
                          <Button size="sm" variant="danger" loading={vote.isPending} onClick={() => vote.mutate({ id: e.id, approve: false })}>
                            Нет
                          </Button>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        pending={createPayment.isPending}
        onSubmit={(data) => createPayment.mutate(data, { onSuccess: () => setPayOpen(false) })}
      />

      <ExpenseModal
        open={expOpen}
        onClose={() => setExpOpen(false)}
        pending={createExpense.isPending}
        onSubmit={(data) => createExpense.mutate(data, { onSuccess: () => setExpOpen(false) })}
      />
    </div>
  );
}

const emptyPayment = { kind: "contract", method: "cash", amount: "", comment: "" };

function PaymentModal({
  open,
  onClose,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  onSubmit: (data: Partial<Payment>) => void;
}) {
  const [form, setForm] = useState(emptyPayment);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const amount = Number(form.amount);
  const valid = form.amount !== "" && amount > 0;

  const submit = () => {
    if (!valid) return;
    onSubmit({ kind: form.kind, method: form.method, amount, comment: form.comment || null });
    setForm(emptyPayment);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новое поступление"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} loading={pending} disabled={!valid}>Провести</Button>
        </>
      }
    >
      <div className="stack gap-12">
        <div className="ak-form-grid">
          <Field label="Тип">
            <Select value={form.kind} onChange={(e) => set({ kind: e.target.value })} options={KIND_OPTIONS} />
          </Field>
          <Field label="Способ">
            <Select value={form.method} onChange={(e) => set({ method: e.target.value })} options={METHOD_OPTIONS} />
          </Field>
          <Field label="Сумма, сом" required>
            <Input type="number" min={0} value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="0" />
          </Field>
        </div>
        <Field label="Комментарий">
          <Input value={form.comment} onChange={(e) => set({ comment: e.target.value })} placeholder="Назначение платежа" />
        </Field>
      </div>
    </Modal>
  );
}

const emptyExpense = { title: "", category: "", amount: "", method: "cash", comment: "" };

function ExpenseModal({
  open,
  onClose,
  pending,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  onSubmit: (data: { title: string; category?: string; amount: number; method?: string; comment?: string }) => void;
}) {
  const [form, setForm] = useState(emptyExpense);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const amount = Number(form.amount);
  const valid = form.title.trim() !== "" && form.amount !== "" && amount > 0;

  const submit = () => {
    if (!valid) return;
    onSubmit({
      title: form.title.trim(),
      category: form.category || undefined,
      amount,
      method: form.method,
      comment: form.comment || undefined,
    });
    setForm(emptyExpense);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Новый расход"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button onClick={submit} loading={pending} disabled={!valid}>Провести</Button>
        </>
      }
    >
      <div className="stack gap-12">
        <Field label="Наименование" required>
          <Input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="За что расход" />
        </Field>
        <div className="ak-form-grid">
          <Field label="Категория">
            <Input value={form.category} onChange={(e) => set({ category: e.target.value })} placeholder="Например, аренда" />
          </Field>
          <Field label="Способ">
            <Select value={form.method} onChange={(e) => set({ method: e.target.value })} options={METHOD_OPTIONS} />
          </Field>
          <Field label="Сумма, сом" required>
            <Input type="number" min={0} value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="0" />
          </Field>
        </div>
        <Field label="Комментарий">
          <Input value={form.comment} onChange={(e) => set({ comment: e.target.value })} placeholder="Детали" />
        </Field>
      </div>
    </Modal>
  );
}
