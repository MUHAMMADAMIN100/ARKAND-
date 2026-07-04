from fastapi import APIRouter, HTTPException
from sqlalchemy import or_, select

from ..core.deps import CurrentUser, DbDep
from ..models import Reminder
from ..schemas.misc import ReminderOut
from ..services import reminders as reminders_service

router = APIRouter()


@router.get("/my", response_model=list[ReminderOut])
async def my_reminders(db: DbDep, user: CurrentUser):
    """
    ДОГ-07 / ЗАД-06: напоминания текущего пользователя.
    Лениво догенерирует актуальные напоминания, затем возвращает адресованные
    пользователю (target_user_id == user) и общие (target_user_id is NULL).
    """
    await reminders_service.generate_reminders(db)
    await db.commit()

    rows = (
        await db.execute(
            select(Reminder)
            .where(or_(Reminder.target_user_id == user.id, Reminder.target_user_id.is_(None)))
            .order_by(Reminder.is_read, Reminder.due_at.is_(None), Reminder.due_at)
        )
    ).scalars().all()
    return [ReminderOut.model_validate(r) for r in rows]


@router.post("/{reminder_id}/read", response_model=ReminderOut)
async def mark_read(reminder_id: int, db: DbDep, user: CurrentUser):
    r = await db.get(Reminder, reminder_id)
    if not r:
        raise HTTPException(status_code=404, detail="Напоминание не найдено")
    r.is_read = True
    await db.commit()
    await db.refresh(r)
    return ReminderOut.model_validate(r)


@router.post("/read-all")
async def mark_all_read(db: DbDep, user: CurrentUser):
    rows = (
        await db.execute(
            select(Reminder).where(
                or_(Reminder.target_user_id == user.id, Reminder.target_user_id.is_(None)),
                Reminder.is_read == False,  # noqa: E712
            )
        )
    ).scalars().all()
    for r in rows:
        r.is_read = True
    await db.commit()
    return {"marked": len(rows)}
