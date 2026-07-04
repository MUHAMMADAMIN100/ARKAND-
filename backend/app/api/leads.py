from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Brief, Lead
from ..models.enums import LeadStatus
from ..schemas.lead import (
    BriefIn,
    BriefOut,
    LeadCreate,
    LeadOut,
    LeadUpdate,
    PriceCalcIn,
    PriceCalcOut,
)
from ..services import pricing

router = APIRouter()


@router.post("/calc-price", response_model=PriceCalcOut)
async def calc_price(data: PriceCalcIn, db: DbDep, user: CurrentUser):
    """БРФ-04: живой автоподсчёт стоимости (без сохранения)."""
    res = await pricing.calculate(db, data.category, data.area, data.floors, data.section_ids, data.tariff_id)
    return PriceCalcOut(
        price=res["price"], breakdown=res["breakdown"],
        pricing_type=res["pricing_type"], tariff_id=res["tariff_id"],
    )


@router.get("", response_model=list[LeadOut])
async def list_leads(
    db: DbDep,
    user: CurrentUser,
    status: str | None = Query(None),
    search: str | None = Query(None),
):
    stmt = select(Lead).order_by(Lead.created_at.desc())
    if status:
        stmt = stmt.where(Lead.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    if search:
        s = search.lower()
        rows = [r for r in rows if s in r.client_name.lower() or s in (r.phone or "")]
    return [LeadOut.model_validate(r) for r in rows]


@router.post("", response_model=LeadOut, status_code=201)
async def create_lead(data: LeadCreate, db: DbDep, user: CurrentUser):
    lead = Lead(**data.model_dump(), status=LeadStatus.INQUIRY.value, created_by_id=user.id)
    db.add(lead)
    await db.commit()
    await db.refresh(lead)
    return LeadOut.model_validate(lead)


@router.get("/{lead_id}", response_model=LeadOut)
async def get_lead(lead_id: int, db: DbDep, user: CurrentUser):
    lead = await db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    return LeadOut.model_validate(lead)


@router.patch("/{lead_id}", response_model=LeadOut)
async def update_lead(lead_id: int, data: LeadUpdate, db: DbDep, user: CurrentUser):
    lead = await db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    payload = data.model_dump(exclude_unset=True)
    # ЗАЯ-04: причина обязательна при отказе
    if payload.get("status") == LeadStatus.REJECTED.value and not (
        payload.get("reject_reason") or lead.reject_reason
    ):
        raise HTTPException(status_code=400, detail="Укажите причину отказа")
    for k, v in payload.items():
        setattr(lead, k, v)
    await db.commit()
    await db.refresh(lead)
    return LeadOut.model_validate(lead)


@router.put("/{lead_id}/brief", response_model=BriefOut)
async def upsert_brief(lead_id: int, data: BriefIn, db: DbDep, user: CurrentUser):
    """БРФ: заполнение брифа + автоподсчёт и сохранение снимка расчёта."""
    lead = await db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Заявка не найдена")

    res = await pricing.calculate(db, data.category, data.area, data.floors, data.section_ids, data.tariff_id)

    brief = (await db.execute(select(Brief).where(Brief.lead_id == lead_id))).scalar_one_or_none()
    if brief is None:
        brief = Brief(lead_id=lead_id)
        db.add(brief)

    brief.category = data.category
    brief.area = data.area
    brief.floors = data.floors
    brief.section_ids = data.section_ids
    brief.tariff_id = res["tariff_id"]
    brief.pricing_type = res["pricing_type"]
    brief.computed_price = res["price"]
    brief.manual_price = data.manual_price
    brief.price_breakdown = res["breakdown"]
    brief.notes = data.notes

    # синхронизируем характеристики в заявку и двигаем статус
    lead.category = data.category
    lead.area = data.area
    lead.floors = data.floors
    if lead.status == LeadStatus.INQUIRY.value:
        lead.status = LeadStatus.BRIEF.value

    await db.commit()
    await db.refresh(brief)
    return BriefOut.model_validate(brief)


@router.get("/{lead_id}/brief", response_model=BriefOut)
async def get_brief(lead_id: int, db: DbDep, user: CurrentUser):
    brief = (await db.execute(select(Brief).where(Brief.lead_id == lead_id))).scalar_one_or_none()
    if not brief:
        raise HTTPException(status_code=404, detail="Бриф не заполнен")
    return BriefOut.model_validate(brief)
