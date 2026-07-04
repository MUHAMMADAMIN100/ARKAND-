from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep, require_roles
from ..models import KpiPlaceholder, Payment, Project, SupervisionInvoice, SupervisionObject
from ..models.enums import (
    InvoiceStatus,
    ProjectStatus,
    Role,
    SupervisionStatus,
)
from ..schemas.finance import KpiOut

router = APIRouter()
_manage = require_roles(Role.ADMIN, Role.OWNER)


@router.get("")
async def kpi_overview(db: DbDep, user: CurrentUser):
    """
    ХОЛ-40/41 / ВЛД-30…32: место под KPI + авторасчёт базовых метрик из данных системы.
    Конкретные метрики уточняются на опыте — заглушки хранятся отдельно.
    """
    projects = (await db.execute(select(Project))).scalars().all()
    supervisions = (await db.execute(select(SupervisionObject))).scalars().all()
    invoices = (await db.execute(select(SupervisionInvoice))).scalars().all()
    payments = (await db.execute(select(Payment))).scalars().all()
    today = date.today()

    computed = {
        "projects_total": len(projects),
        "projects_in_work": sum(1 for p in projects if p.status == ProjectStatus.IN_WORK.value),
        "projects_on_approval": sum(1 for p in projects if p.status == ProjectStatus.ON_APPROVAL.value),
        "projects_done": sum(1 for p in projects if p.status == ProjectStatus.DONE.value),
        "supervision_active": sum(1 for s in supervisions if s.status == SupervisionStatus.ACTIVE.value),
        "overdue_invoices": sum(1 for i in invoices if i.status == InvoiceStatus.OVERDUE.value),
        "income_month": round(
            sum(
                float(p.amount)
                for p in payments
                if p.paid_on and p.paid_on.year == today.year and p.paid_on.month == today.month
            ),
            2,
        ),
    }

    placeholders = (await db.execute(select(KpiPlaceholder).order_by(KpiPlaceholder.scope))).scalars().all()
    return {
        "computed": computed,
        "placeholders": [KpiOut.model_validate(k).model_dump() for k in placeholders],
    }


@router.post("", response_model=KpiOut, dependencies=[Depends(_manage)])
async def create_placeholder(data: KpiOut, db: DbDep):
    k = KpiPlaceholder(
        scope=data.scope, subject=data.subject, metric=data.metric,
        value=data.value, unit=data.unit, auto=data.auto,
    )
    db.add(k)
    await db.commit()
    await db.refresh(k)
    return KpiOut.model_validate(k)
