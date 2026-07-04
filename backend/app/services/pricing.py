from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Section, Tariff


async def resolve_tariff(db: AsyncSession, category: str, tariff_id: int | None) -> Tariff | None:
    if tariff_id:
        t = await db.get(Tariff, tariff_id)
        if t:
            return t
    # активный тариф по категории
    return (
        await db.execute(
            select(Tariff).where(Tariff.category == category, Tariff.is_active == True)  # noqa: E712
        )
    ).scalars().first()


async def calculate(
    db: AsyncSession,
    category: str,
    area: float,
    floors: int,
    section_ids: list[int],
    tariff_id: int | None = None,
) -> dict:
    """
    БРФ-04: автоподсчёт стоимости.
    Итог = (base + price_per_m2 * площадь) * коэф. этажности + сумма выбранных разделов.
    Коэф. этажности = 1 + floor_coef * (этажей − 1).
    """
    tariff = await resolve_tariff(db, category, tariff_id)
    area = float(area or 0)
    floors = int(floors or 1)

    if tariff is None:
        return {
            "price": 0.0,
            "pricing_type": "fixed",
            "tariff_id": None,
            "breakdown": {"error": "Тариф для категории не найден", "base": 0, "sections": []},
        }

    base = float(tariff.base_price)
    per_m2 = float(tariff.price_per_m2)
    area_component = per_m2 * area
    floor_multiplier = 1 + float(tariff.floor_coef) * max(0, floors - 1)
    core = (base + area_component) * floor_multiplier

    sections_detail: list[dict] = []
    sections_total = 0.0
    if section_ids:
        rows = (
            await db.execute(select(Section).where(Section.id.in_(section_ids)))
        ).scalars().all()
        for s in rows:
            price = float(s.price)
            sections_total += price
            sections_detail.append({"id": s.id, "name": s.name, "price": price})

    total = round(core + sections_total, 2)

    breakdown = {
        "tariff_name": tariff.name,
        "base": round(base, 2),
        "price_per_m2": round(per_m2, 2),
        "area": area,
        "area_component": round(area_component, 2),
        "floors": floors,
        "floor_multiplier": round(floor_multiplier, 3),
        "core": round(core, 2),
        "sections": sections_detail,
        "sections_total": round(sections_total, 2),
        "total": total,
    }
    return {
        "price": total,
        "pricing_type": tariff.pricing_type,
        "tariff_id": tariff.id,
        "breakdown": breakdown,
    }


async def geodesy_price(db: AsyncSession, category: str, area: float, tariff_id: int | None = None) -> float:
    """ДОП-02: автоподсчёт стоимости геодезии от площади."""
    tariff = await resolve_tariff(db, category, tariff_id)
    rate = float(tariff.geodesy_price_per_m2) if tariff else 0.0
    return round(rate * float(area or 0), 2)
