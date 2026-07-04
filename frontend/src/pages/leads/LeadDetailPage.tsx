import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHead,
  Field,
  Icon,
  InfoRow,
  Input,
  Loading,
  Modal,
  Select,
  Textarea,
  statusTone,
} from "@/shared/ui";
import { money, formatDate } from "@/shared/lib/format";
import { useCities, useSections, useTariffs } from "@/entities/refs";
import { useMeta, labelOf } from "@/entities/meta";
import { calcPrice, useLead, useSaveBrief, useUpdateLead, type PriceCalc } from "@/entities/lead";
import {
  openContractDoc,
  useContractByLead,
  useCreateContract,
  usePayItem,
} from "@/entities/contract";

export function LeadDetailPage() {
  const { id } = useParams();
  const leadId = Number(id);
  const lead = useLead(leadId);
  const meta = useMeta();
  const cities = useCities();
  const sections = useSections();
  const tariffs = useTariffs();
  const saveBrief = useSaveBrief(leadId);
  const updateLead = useUpdateLead();
  const contract = useContractByLead(leadId);
  const createContract = useCreateContract();

  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [contractOpen, setContractOpen] = useState(false);

  if (lead.isLoading || !lead.data) return <Loading />;
  const l = lead.data;
  const cityName = cities.data?.find((c) => c.id === l.city_id)?.name;

  return (
    <div className="stack gap-16">
      <div>
        <Link to="/leads" className="back-link">
          <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> К заявкам
        </Link>
        <div className="row gap-12 wrap">
          <h1 className="page-title">{l.client_name}</h1>
          <Badge tone={statusTone(l.status)}>{labelOf(meta.data?.lead_statuses, l.status)}</Badge>
          <div className="right row gap-8">
            {l.status !== "rejected" && l.status !== "contract" && (
              <Button variant="secondary" onClick={() => setRejectOpen(true)}>
                Отметить отказ
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="stack gap-16">
          <BriefCard
            lead={l}
            tariffId={l.brief?.tariff_id ?? null}
            categories={meta.data?.categories ?? []}
            pricingTypes={meta.data?.pricing_types ?? []}
            sections={sections.data ?? []}
            saving={saveBrief.isPending}
            onSave={(data) => saveBrief.mutate(data)}
          />

          <ContractCard
            leadId={leadId}
            hasBrief={!!l.brief}
            contract={contract.data ?? null}
            onCreate={() => setContractOpen(true)}
          />
        </div>

        <Card>
          <CardHead title="О клиенте" />
          <CardBody>
            <InfoRow k="Телефон" v={l.phone} />
            <InfoRow k="E-mail" v={l.email || "—"} />
            <InfoRow k="Город" v={cityName || "—"} />
            <InfoRow k="Адрес" v={l.address || "—"} />
            <InfoRow k="Категория" v={labelOf(meta.data?.categories, l.category)} />
            <InfoRow k="Площадь" v={l.area ? `${l.area} м²` : "—"} />
            <InfoRow k="Этажность" v={l.floors ?? "—"} />
            {l.comment && <InfoRow k="Комментарий" v={l.comment} />}
            {l.status === "rejected" && l.reject_reason && (
              <div style={{ marginTop: 10 }}>
                <Badge tone="danger">Причина отказа</Badge>
                <div className="small" style={{ marginTop: 6 }}>{l.reject_reason}</div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Отказ */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Причина отказа"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>Отмена</Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              onClick={() => {
                updateLead.mutate(
                  { id: leadId, data: { status: "rejected", reject_reason: reason } },
                  { onSuccess: () => setRejectOpen(false) },
                );
              }}
            >
              Отметить отказ
            </Button>
          </>
        }
      >
        <Field label="Почему клиент не дошёл до договора" hint="Видно владельцу в отчёте по несостоявшимся заявкам">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Например: высокая стоимость" />
        </Field>
      </Modal>

      {/* Создание договора */}
      <ContractCreateModal
        open={contractOpen}
        onClose={() => setContractOpen(false)}
        pending={createContract.isPending}
        total={l.brief?.final_price ?? 0}
        onSubmit={(scheme, firstDue, interval) =>
          createContract.mutate(
            { lead_id: leadId, schedule_scheme: scheme, first_due_date: firstDue, interval_days: interval },
            { onSuccess: () => setContractOpen(false) },
          )
        }
      />
    </div>
  );
}

/* ============ Бриф с живым расчётом (защита от торга) ============ */
function BriefCard({
  lead,
  categories,
  pricingTypes,
  sections,
  saving,
  onSave,
}: {
  lead: ReturnType<typeof useLead>["data"] & object;
  tariffId: number | null;
  categories: { value: string; label: string }[];
  pricingTypes: { value: string; label: string }[];
  sections: { id: number; name: string; price: number }[];
  saving: boolean;
  onSave: (data: any) => void;
}) {
  const b = lead.brief;
  const [category, setCategory] = useState(b?.category ?? lead.category ?? "");
  const [area, setArea] = useState<number>(b?.area ?? lead.area ?? 0);
  const [floors, setFloors] = useState<number>(b?.floors ?? lead.floors ?? 1);
  const [sectionIds, setSectionIds] = useState<number[]>(b?.section_ids ?? []);
  const [manualPrice, setManualPrice] = useState<number | null>(b?.manual_price ?? null);
  const [notes, setNotes] = useState(b?.notes ?? "");
  const [calc, setCalc] = useState<PriceCalc | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!category) {
      setCalc(null);
      return;
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        const res = await calcPrice({ category, area: Number(area) || 0, floors: Number(floors) || 1, section_ids: sectionIds });
        setCalc(res);
      } catch {
        /* игнор */
      }
    }, 280);
    return () => window.clearTimeout(timer.current);
  }, [category, area, floors, sectionIds]);

  const isIndividual = calc?.pricing_type === "individual";
  const finalPrice = isIndividual && manualPrice != null ? manualPrice : calc?.price ?? 0;

  const toggleSection = (sid: number) =>
    setSectionIds((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));

  const save = () => {
    if (!category) return;
    onSave({
      category,
      area: Number(area) || 0,
      floors: Number(floors) || 1,
      section_ids: sectionIds,
      pricing_type: calc?.pricing_type ?? "fixed",
      manual_price: isIndividual ? manualPrice : null,
      notes,
    });
  };

  return (
    <Card>
      <CardHead title="Бриф и расчёт стоимости" actions={<Badge tone="brand">{labelOf(pricingTypes, calc?.pricing_type)}</Badge>} />
      <CardBody>
        <div className="ak-form-grid">
          <Field label="Категория объекта" required>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} placeholder="—" options={categories} />
          </Field>
          <Field label="Площадь, м²">
            <Input type="number" value={area || ""} onChange={(e) => setArea(Number(e.target.value))} />
          </Field>
          <Field label="Этажность">
            <Input type="number" value={floors || ""} onChange={(e) => setFloors(Number(e.target.value))} />
          </Field>
          {isIndividual && (
            <Field label="Индивидуальная цена, сом" hint="Для индивидуального тарифа">
              <Input type="number" value={manualPrice ?? ""} onChange={(e) => setManualPrice(e.target.value ? Number(e.target.value) : null)} />
            </Field>
          )}
        </div>

        <div style={{ margin: "14px 0 8px" }} className="ak-label">Набор разделов</div>
        <div className="chips">
          {sections.map((s) => (
            <span
              key={s.id}
              className={"chip" + (sectionIds.includes(s.id) ? " chip--active" : "")}
              onClick={() => toggleSection(s.id)}
            >
              {sectionIds.includes(s.id) && <Icon name="check" size={13} />}
              {s.name} · {money(s.price)}
            </span>
          ))}
        </div>

        <Field label="Заметки" className="" >
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Что клиент хотел изначально" style={{ minHeight: 60, marginTop: 8 }} />
        </Field>

        <div
          style={{
            marginTop: 16,
            padding: "16px 18px",
            background: "var(--brand-050)",
            border: "1px solid var(--brand-100)",
            borderRadius: "var(--radius)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div className="small" style={{ color: "var(--ink-600)", fontWeight: 600 }}>Итоговая стоимость проекта</div>
            <div style={{ fontSize: 26, fontWeight: 800, color: "var(--ink-900)" }} className="mono">
              {money(finalPrice)}
            </div>
            {calc?.breakdown?.total != null && !isIndividual && (
              <div className="tiny muted">
                база {money(calc.breakdown.base)} + площадь {money(calc.breakdown.area_component)} × коэф. этажности{" "}
                {calc.breakdown.floor_multiplier} + разделы {money(calc.breakdown.sections_total)}
              </div>
            )}
          </div>
          <Button onClick={save} loading={saving} disabled={!category}>
            Сохранить бриф
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

/* ============ Договор и график оплаты ============ */
function ContractCard({
  hasBrief,
  contract,
  onCreate,
}: {
  leadId: number;
  hasBrief: boolean;
  contract: import("@/entities/contract").Contract | null;
  onCreate: () => void;
}) {
  const payItem = usePayItem(contract?.id ?? 0);

  if (!contract) {
    return (
      <Card>
        <CardHead title="Договор" />
        <CardBody>
          {!hasBrief ? (
            <div className="muted small">Сначала заполните и сохраните бриф — по нему сформируется договор.</div>
          ) : (
            <div className="row gap-12 wrap">
              <div className="muted small grow">Договор ещё не создан. График оплаты 50/30/20 (настраивается).</div>
              <Button onClick={onCreate}>
                <Icon name="document" size={17} /> Создать договор
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHead
        title={`Договор № ${contract.number}`}
        actions={
          contract.project_id ? (
            <Link to={`/projects/${contract.project_id}`}>
              <Badge tone="success">Проект запущен →</Badge>
            </Link>
          ) : (
            <Badge tone="warning">Ожидает предоплаты</Badge>
          )
        }
      />
      <CardBody>
        <div className="row gap-8 wrap" style={{ marginBottom: 14 }}>
          <Button size="sm" variant="secondary" onClick={() => openContractDoc(contract.id, "contract")}>
            <Icon name="document" size={15} /> Договор
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openContractDoc(contract.id, "application")}>
            Заявление
          </Button>
          <Button size="sm" variant="secondary" onClick={() => openContractDoc(contract.id, "letterhead")}>
            Бланк
          </Button>
        </div>

        <div className="stack gap-8">
          {contract.items.map((it) => (
            <div
              key={it.id}
              className="row gap-12 wrap"
              style={{ padding: "11px 13px", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}
            >
              <div className="grow" style={{ minWidth: 0 }}>
                <b>Платёж {it.order + 1}</b> <span className="small muted">· {Number(it.percent)}%</span>
                <div className="tiny muted">до {formatDate(it.due_date)}</div>
              </div>
              <span className="mono nowrap">{money(it.amount)}</span>
              {it.status === "paid" ? (
                <Badge tone="success" dot>Оплачено</Badge>
              ) : (
                <Button
                  size="sm"
                  loading={payItem.isPending}
                  onClick={() => payItem.mutate(it.id)}
                >
                  Подтвердить оплату
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="ak-info" style={{ marginTop: 12, fontWeight: 700 }}>
          <span>Итого</span>
          <span className="mono">{money(contract.total_amount)}</span>
        </div>
      </CardBody>
    </Card>
  );
}

/* ============ Модалка создания договора ============ */
function ContractCreateModal({
  open,
  onClose,
  pending,
  total,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  pending: boolean;
  total: number;
  onSubmit: (scheme: number[], firstDue: string, interval: number) => void;
}) {
  const presets = useMemo(
    () => [
      { label: "50 / 30 / 20", value: [50, 30, 20] },
      { label: "50 / 50", value: [50, 50] },
      { label: "100%", value: [100] },
      { label: "40 / 30 / 30", value: [40, 30, 30] },
    ],
    [],
  );
  const [scheme, setScheme] = useState<number[]>([50, 30, 20]);
  const [firstDue, setFirstDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [interval, setIntervalDays] = useState(30);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Создание договора"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Отмена</Button>
          <Button loading={pending} onClick={() => onSubmit(scheme, firstDue, interval)}>Создать договор</Button>
        </>
      }
    >
      <div className="stack gap-14">
        <InfoRow k="Сумма по брифу" v={<span className="mono">{money(total)}</span>} />
        <Field label="График оплаты">
          <div className="chips">
            {presets.map((p) => (
              <span
                key={p.label}
                className={"chip" + (JSON.stringify(p.value) === JSON.stringify(scheme) ? " chip--active" : "")}
                onClick={() => setScheme(p.value)}
              >
                {p.label}
              </span>
            ))}
          </div>
        </Field>
        <div className="ak-form-grid">
          <Field label="Дата первого платежа">
            <Input type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} />
          </Field>
          <Field label="Интервал между платежами, дней">
            <Input type="number" value={interval} onChange={(e) => setIntervalDays(Number(e.target.value) || 30)} />
          </Field>
        </div>
        <div className="stack gap-6">
          {scheme.map((pct, i) => (
            <div key={i} className="ak-info">
              <span>Платёж {i + 1} · {pct}%</span>
              <span className="mono">{money(Math.round((total * pct) / 100))}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
