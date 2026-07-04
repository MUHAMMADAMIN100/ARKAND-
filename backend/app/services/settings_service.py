from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import SystemSetting

# Значения по умолчанию + описания (ДОГ-03 настраивается, ХОЛ-21 порог, КАС-03 лимит).
DEFAULTS: dict[str, tuple[str, str]] = {
    "payment_scheme": ("50,30,20", "График оплаты по договору, % (ДОГ-03, настраивается)"),
    "payment_interval_days": ("30", "Интервал между платежами графика, дней"),
    "large_expense_threshold": ("20000", "Порог крупного расхода — требует согласия владельцев (ХОЛ-21)"),
    "cashier_limit": ("50000", "Лимит оборота кассы проектной (КАС-03)"),
    "supervision_due_day": ("10", "День месяца — срок оплаты надзора (СБР-02)"),
    "company_name": ("ООО «Arkand Проект»", "Наименование организации для документов (ДОГ-01)"),
    "company_requisites": (
        "г. Душанбе, ул. Рудаки, 1 · ИНН 000000000 · р/с 00000000000000000000",
        "Реквизиты ООО для фирменного бланка и договора",
    ),
    "director_name": ("Довуд", "Руководитель — подпись в документах"),
    "owner_ids": ("", "ID владельцев для согласования крупных расходов (через запятую)"),
}


async def get_setting(db: AsyncSession, key: str, default: str | None = None) -> str:
    row = (await db.execute(select(SystemSetting).where(SystemSetting.key == key))).scalar_one_or_none()
    if row is not None:
        return row.value
    if key in DEFAULTS:
        return DEFAULTS[key][0]
    return default if default is not None else ""


async def set_setting(db: AsyncSession, key: str, value: str) -> SystemSetting:
    row = (await db.execute(select(SystemSetting).where(SystemSetting.key == key))).scalar_one_or_none()
    if row is None:
        row = SystemSetting(key=key, value=value, description=DEFAULTS.get(key, ("", None))[1])
        db.add(row)
    else:
        row.value = value
    await db.flush()
    return row


async def get_scheme(db: AsyncSession) -> list[float]:
    raw = await get_setting(db, "payment_scheme", "50,30,20")
    try:
        parts = [float(p.strip()) for p in raw.split(",") if p.strip()]
        return parts or [50, 30, 20]
    except ValueError:
        return [50, 30, 20]


async def get_int(db: AsyncSession, key: str, default: int) -> int:
    try:
        return int(float(await get_setting(db, key, str(default))))
    except (ValueError, TypeError):
        return default


async def get_owner_ids(db: AsyncSession) -> list[int]:
    raw = await get_setting(db, "owner_ids", "")
    ids: list[int] = []
    for p in raw.split(","):
        p = p.strip()
        if p.isdigit():
            ids.append(int(p))
    return ids


async def ensure_defaults(db: AsyncSession) -> None:
    existing = {
        r.key for r in (await db.execute(select(SystemSetting))).scalars().all()
    }
    for key, (value, desc) in DEFAULTS.items():
        if key not in existing:
            db.add(SystemSetting(key=key, value=value, description=desc))
    await db.flush()
