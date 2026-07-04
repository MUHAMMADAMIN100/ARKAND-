from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import PaymentPlanItem, SupervisionInvoice, SupervisionObject
from ..models.enums import InvoiceStatus, PaymentItemStatus, SupervisionStatus
from . import settings_service


def _month_iter(start: date, end: date):
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        yield y, m
        m += 1
        if m > 12:
            m = 1
            y += 1


async def ensure_supervision_invoices(
    db: AsyncSession, supervision: SupervisionObject, until: date | None = None
) -> int:
    """СБР-02: помесячное начисление оплаты за надзор от даты старта до текущего месяца."""
    if supervision.status != SupervisionStatus.ACTIVE.value:
        return 0
    if float(supervision.supervision_amount or 0) <= 0:
        return 0

    start = supervision.started_on or supervision.created_at.date() if supervision.created_at else date.today()
    if isinstance(start, datetime):
        start = start.date()
    until = until or date.today()

    existing = {
        (inv.period_year, inv.period_month)
        for inv in (
            await db.execute(
                select(SupervisionInvoice).where(SupervisionInvoice.supervision_id == supervision.id)
            )
        ).scalars().all()
    }

    due_day = await settings_service.get_int(db, "supervision_due_day", 10)
    created = 0
    for y, m in _month_iter(start, until):
        if (y, m) in existing:
            continue
        try:
            due = date(y, m, min(due_day, 28))
        except ValueError:
            due = date(y, m, 28)
        status = InvoiceStatus.DUE.value
        if due < date.today():
            status = InvoiceStatus.OVERDUE.value
        db.add(
            SupervisionInvoice(
                supervision_id=supervision.id,
                period_year=y,
                period_month=m,
                amount=float(supervision.supervision_amount),
                due_date=due,
                status=status,
            )
        )
        created += 1
    await db.flush()
    return created


async def run_monthly_billing(db: AsyncSession) -> dict:
    """Прогон по всем активным объектам надзора + обновление просрочек."""
    objs = (
        await db.execute(
            select(SupervisionObject).where(SupervisionObject.status == SupervisionStatus.ACTIVE.value)
        )
    ).scalars().all()
    total_created = 0
    for o in objs:
        total_created += await ensure_supervision_invoices(db, o)
    overdue = await refresh_overdue(db)
    await db.commit()
    return {"invoices_created": total_created, "overdue_marked": overdue}


async def refresh_overdue(db: AsyncSession) -> int:
    """Помечает просроченные начисления надзора и платежи по договору (СБР-05)."""
    today = date.today()
    count = 0

    invoices = (
        await db.execute(
            select(SupervisionInvoice).where(SupervisionInvoice.status == InvoiceStatus.DUE.value)
        )
    ).scalars().all()
    for inv in invoices:
        if inv.due_date and inv.due_date < today:
            inv.status = InvoiceStatus.OVERDUE.value
            count += 1

    items = (
        await db.execute(
            select(PaymentPlanItem).where(PaymentPlanItem.status == PaymentItemStatus.PENDING.value)
        )
    ).scalars().all()
    for it in items:
        if it.due_date and it.due_date < today:
            it.status = PaymentItemStatus.OVERDUE.value
            count += 1

    await db.flush()
    return count
