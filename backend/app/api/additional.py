from datetime import date

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import AdditionalService, Payment, Project
from ..models.enums import AdditionalServiceType, PaymentKind
from ..schemas.project import AdditionalIn, AdditionalOut, AdditionalUpdate
from ..services import pricing

router = APIRouter()


@router.get("/geodesy-price")
async def geodesy_price(db: DbDep, user: CurrentUser, category: str, area: float):
    """ДОП-02: автоподсчёт стоимости геодезии от площади."""
    price = await pricing.geodesy_price(db, category, area)
    return {"price": price}


@router.get("", response_model=list[AdditionalOut])
async def list_services(db: DbDep, user: CurrentUser, project_id: int | None = Query(None)):
    stmt = select(AdditionalService).order_by(AdditionalService.created_at.desc())
    if project_id:
        stmt = stmt.where(AdditionalService.project_id == project_id)
    rows = (await db.execute(stmt)).scalars().all()
    return [AdditionalOut.model_validate(r) for r in rows]


@router.post("", response_model=AdditionalOut, status_code=201)
async def create_service(data: AdditionalIn, db: DbDep, user: CurrentUser, project_id: int = Query(...)):
    """
    ДОП-01/03: доп. услуга (геодезия) или платная доработка после согласования.
    Учитывается отдельно от основной стоимости проекта (ДОП-05); ведётся история (ДОП-04).
    """
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Проект не найден")

    price = data.price
    if data.type == AdditionalServiceType.GEODESY.value and price is None and data.area:
        price = await pricing.geodesy_price(db, project.category, data.area)

    service = AdditionalService(
        project_id=project_id,
        type=data.type,
        title=data.title,
        description=data.description,
        price=price or 0,
        area=data.area,
        performer_id=data.performer_id,
        created_by_id=user.id,
    )
    db.add(service)
    await db.commit()
    await db.refresh(service)
    return AdditionalOut.model_validate(service)


@router.patch("/{service_id}", response_model=AdditionalOut)
async def update_service(service_id: int, data: AdditionalUpdate, db: DbDep, user: CurrentUser):
    service = await db.get(AdditionalService, service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Доп. услуга не найдена")
    was_paid = service.is_paid
    payload = data.model_dump(exclude_unset=True)
    for k, v in payload.items():
        if k == "price" and v is None:
            continue
        setattr(service, k, v)

    # ДОП-05 / ФИН-03: отметка оплаты доп. услуги фиксирует поступление (kind=additional)
    if payload.get("is_paid") is True and not was_paid:
        db.add(
            Payment(
                kind=PaymentKind.ADDITIONAL.value,
                method="cash",
                project_id=service.project_id,
                additional_service_id=service.id,
                amount=float(service.price),
                paid_on=date.today(),
                confirmed_by_id=user.id,
                created_by_id=user.id,
                comment=f"Оплата доп. услуги: {service.title}",
            )
        )
    elif payload.get("is_paid") is False and was_paid:
        existing = (
            await db.execute(
                select(Payment).where(
                    Payment.additional_service_id == service.id,
                    Payment.kind == PaymentKind.ADDITIONAL.value,
                )
            )
        ).scalars().all()
        for p in existing:
            await db.delete(p)

    await db.commit()
    await db.refresh(service)
    return AdditionalOut.model_validate(service)


@router.delete("/{service_id}")
async def delete_service(service_id: int, db: DbDep, user: CurrentUser):
    service = await db.get(AdditionalService, service_id)
    if not service:
        raise HTTPException(status_code=404, detail="Доп. услуга не найдена")
    await db.delete(service)
    await db.commit()
    return {"ok": True}
