from collections import defaultdict

from fastapi import APIRouter
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import (
    AdditionalService,
    Approval,
    City,
    Contract,
    Lead,
    PaymentPlanItem,
    Project,
    ProjectStage,
    SupervisionInvoice,
    SupervisionObject,
)
from ..models.enums import (
    STAGE_LABELS,
    InvoiceStatus,
    LeadStatus,
    PaymentItemStatus,
    StageStatus,
    StageType,
)

router = APIRouter()


def _current_stage(stages: list[ProjectStage]) -> dict | None:
    stages = sorted(stages, key=lambda s: s.order)
    active = next((s for s in stages if s.status in {StageStatus.IN_WORK.value, StageStatus.ON_APPROVAL.value}), None)
    if not active:
        active = next((s for s in reversed(stages) if s.status == StageStatus.DONE.value), None)
    if not active:
        return None
    label = STAGE_LABELS.get(StageType(active.type), active.type) if active.type in {s.value for s in StageType} else active.type
    return {"type": active.type, "label": label, "status": active.status, "due_date": active.due_date}


# ОТЧ-01: проекты в работе и текущий этап
@router.get("/projects-in-work")
async def projects_in_work(db: DbDep, user: CurrentUser):
    projects = (await db.execute(select(Project))).scalars().all()
    out = []
    for p in projects:
        out.append({
            "id": p.id, "code": p.code, "client_name": p.client_name,
            "status": p.status, "amount": float(p.amount), "deadline": p.deadline,
            "current_stage": _current_stage(list(p.stages)),
        })
    return out


# ОТЧ-02: сроки выполнения по этапам
@router.get("/stage-deadlines")
async def stage_deadlines(db: DbDep, user: CurrentUser):
    stages = (await db.execute(select(ProjectStage).order_by(ProjectStage.due_date))).scalars().all()
    projects = {p.id: p for p in (await db.execute(select(Project))).scalars().all()}
    out = []
    for s in stages:
        p = projects.get(s.project_id)
        out.append({
            "project_id": s.project_id,
            "project_code": p.code if p else None,
            "stage": STAGE_LABELS.get(StageType(s.type), s.type) if s.type in {t.value for t in StageType} else s.type,
            "status": s.status, "due_date": s.due_date,
        })
    return out


# ОТЧ-03: история оплат по проектам
@router.get("/payments-history")
async def payments_history(db: DbDep, user: CurrentUser):
    contracts = (await db.execute(select(Contract))).scalars().all()
    out = []
    for c in contracts:
        for it in sorted(c.items, key=lambda x: x.order):
            out.append({
                "contract": c.number, "client": c.client_name, "project_id": c.project_id,
                "order": it.order + 1, "percent": float(it.percent), "amount": float(it.amount),
                "due_date": it.due_date, "status": it.status,
            })
    return out


# ОТЧ-04: история изменений и доп. работ
@router.get("/revisions")
async def revisions(db: DbDep, user: CurrentUser):
    rows = (await db.execute(select(AdditionalService).order_by(AdditionalService.created_at.desc()))).scalars().all()
    return [
        {
            "id": r.id, "project_id": r.project_id, "type": r.type, "title": r.title,
            "price": float(r.price), "is_paid": r.is_paid, "created_at": r.created_at,
        }
        for r in rows
    ]


# ОТЧ-05: согласования и ответственные по этапам
@router.get("/approvals")
async def approvals_report(db: DbDep, user: CurrentUser):
    rows = (await db.execute(select(Approval))).scalars().all()
    return [
        {
            "project_id": a.project_id, "subject": a.subject,
            "client_approved": a.client_approved, "client_approved_at": a.client_approved_at,
            "management_approved": a.management_approved, "management_approved_at": a.management_approved_at,
            "fully_approved": a.fully_approved,
        }
        for a in rows
    ]


# ОТЧ-06: заявки, не дошедшие до договора
@router.get("/lost-leads")
async def lost_leads(db: DbDep, user: CurrentUser):
    rows = (
        await db.execute(select(Lead).where(Lead.status == LeadStatus.REJECTED.value))
    ).scalars().all()
    return [
        {
            "id": l.id, "client_name": l.client_name, "phone": l.phone,
            "reject_reason": l.reject_reason, "created_at": l.created_at,
        }
        for l in rows
    ]


# ОТЧ-07: надзор — статус всех объектов (~47)
@router.get("/supervision-status")
async def supervision_status(db: DbDep, user: CurrentUser):
    rows = (await db.execute(select(SupervisionObject))).scalars().all()
    return [
        {
            "id": s.id, "code": s.code, "developer_name": s.developer_name,
            "address": s.address, "current_stage": s.current_stage, "status": s.status,
            "amount": float(s.supervision_amount), "imported": s.imported,
        }
        for s in rows
    ]


# ОТЧ-08: кто оплатил надзор, кто должен
@router.get("/supervision-collection")
async def supervision_collection(db: DbDep, user: CurrentUser):
    objs = {o.id: o for o in (await db.execute(select(SupervisionObject))).scalars().all()}
    invoices = (await db.execute(select(SupervisionInvoice))).scalars().all()
    agg: dict[int, dict] = {}
    for inv in invoices:
        o = objs.get(inv.supervision_id)
        if not o:
            continue
        row = agg.setdefault(inv.supervision_id, {
            "supervision_id": inv.supervision_id, "developer_name": o.developer_name,
            "paid": 0.0, "due": 0.0, "overdue": 0.0,
        })
        amt = float(inv.amount)
        if inv.status == InvoiceStatus.PAID.value:
            row["paid"] += amt
        elif inv.status == InvoiceStatus.OVERDUE.value:
            row["overdue"] += amt
            row["due"] += amt
        else:
            row["due"] += amt
    return list(agg.values())


# ОТЧ-09: аналитика по объекту и городу
@router.get("/analytics")
async def analytics(db: DbDep, user: CurrentUser):
    cities = {c.id: c.name for c in (await db.execute(select(City))).scalars().all()}
    projects = (await db.execute(select(Project))).scalars().all()
    supervisions = (await db.execute(select(SupervisionObject))).scalars().all()

    by_city: dict = defaultdict(lambda: {"projects": 0, "projects_amount": 0.0, "supervision": 0})
    for p in projects:
        key = cities.get(p.city_id, "Без города")
        by_city[key]["projects"] += 1
        by_city[key]["projects_amount"] += float(p.amount)
    for s in supervisions:
        key = cities.get(s.city_id, "Без города")
        by_city[key]["supervision"] += 1

    return [{"city": k, **v} for k, v in by_city.items()]
