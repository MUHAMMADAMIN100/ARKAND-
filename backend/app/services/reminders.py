"""
Генерация напоминаний: даты оплаты по договору (ДОГ-07), сроки задач и этапов (ЗАД-06).
Идемпотентно: не создаёт дубли по ключу (kind, entity_id).
"""
from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Contract, PaymentPlanItem, Project, ProjectStage, Reminder, Task
from ..models.enums import (
    STAGE_LABELS,
    PaymentItemStatus,
    StageStatus,
    StageType,
    TaskStatus,
)

DAYS_AHEAD = 7


def _dt(d: date) -> datetime:
    return datetime.combine(d, datetime.min.time())


def _stage_label(t: str) -> str:
    if t in {s.value for s in StageType}:
        return STAGE_LABELS.get(StageType(t), t)
    return t


async def generate_reminders(db: AsyncSession) -> int:
    today = date.today()
    horizon = today + timedelta(days=DAYS_AHEAD)

    existing = {
        (kind, eid)
        for kind, eid in (await db.execute(select(Reminder.kind, Reminder.entity_id))).all()
    }
    created = 0

    # --- Платежи по договору (ДОГ-07) ---
    items = (
        await db.execute(
            select(PaymentPlanItem).where(
                PaymentPlanItem.status.in_([PaymentItemStatus.PENDING.value, PaymentItemStatus.OVERDUE.value])
            )
        )
    ).scalars().all()
    contracts = {c.id: c for c in (await db.execute(select(Contract))).scalars().all()}
    for it in items:
        if not it.due_date or it.due_date > horizon or ("payment", it.id) in existing:
            continue
        c = contracts.get(it.contract_id)
        num = c.number if c else str(it.contract_id)
        overdue = it.due_date < today
        db.add(
            Reminder(
                kind="payment",
                title=f"Оплата по договору {num}: платёж {it.order + 1}",
                body=f"{'Просрочено' if overdue else 'Приближается срок'} — до {it.due_date.strftime('%d.%m.%Y')}",
                due_at=_dt(it.due_date),
                target_user_id=None,  # видно ответственным за деньги (управление)
                entity_type="contract",
                entity_id=it.id,
            )
        )
        created += 1

    # --- Задачи (ЗАД-06) ---
    tasks = (
        await db.execute(select(Task).where(Task.status != TaskStatus.DONE.value))
    ).scalars().all()
    for t in tasks:
        if not t.due_date or t.due_date > horizon or ("task", t.id) in existing:
            continue
        overdue = t.due_date < today
        db.add(
            Reminder(
                kind="task",
                title=f"Задача: {t.title}",
                body=f"{'Просрочено' if overdue else 'Срок'} — до {t.due_date.strftime('%d.%m.%Y')}",
                due_at=_dt(t.due_date),
                target_user_id=t.assignee_id,
                entity_type="task",
                entity_id=t.id,
            )
        )
        created += 1

    # --- Этапы (ЗАД-06 / ПРО-02) ---
    stages = (
        await db.execute(
            select(ProjectStage).where(
                ProjectStage.status.in_([StageStatus.IN_WORK.value, StageStatus.ON_APPROVAL.value])
            )
        )
    ).scalars().all()
    projects = {p.id: p for p in (await db.execute(select(Project))).scalars().all()}
    for s in stages:
        if not s.due_date or s.due_date > horizon or ("stage", s.id) in existing:
            continue
        p = projects.get(s.project_id)
        db.add(
            Reminder(
                kind="stage",
                title=f"Этап «{_stage_label(s.type)}»{f' — {p.code}' if p else ''}",
                body=f"Срок до {s.due_date.strftime('%d.%m.%Y')}",
                due_at=_dt(s.due_date),
                target_user_id=p.chief_id if p else None,
                entity_type="stage",
                entity_id=s.id,
            )
        )
        created += 1

    await db.flush()
    return created
