from datetime import date, datetime

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep, require_roles
from ..models import City, Payment, SupervisionInvoice, SupervisionObject
from ..models.enums import InvoiceStatus, PaymentKind, Role, SupervisionStatus
from ..schemas.supervision import (
    InvoiceOut,
    SupervisionCreate,
    SupervisionListOut,
    SupervisionOut,
    SupervisionUpdate,
)
from ..services import billing, importer, project_service

router = APIRouter()
_manage = require_roles(Role.ADMIN, Role.OWNER, Role.CHIEF_ARCHITECT, Role.COLLECTION_MANAGER)


async def _load(db, sup_id: int) -> SupervisionObject:
    o = await db.get(SupervisionObject, sup_id)
    if not o:
        raise HTTPException(status_code=404, detail="Объект надзора не найден")
    return o


# ---------- Список всех начислений (для менеджера сбора, ОТЧ-08) ----------
@router.get("/invoices", response_model=list[InvoiceOut])
async def list_all_invoices(db: DbDep, user: CurrentUser, status: str | None = Query(None)):
    stmt = select(SupervisionInvoice).order_by(
        SupervisionInvoice.period_year.desc(), SupervisionInvoice.period_month.desc()
    )
    if status:
        stmt = stmt.where(SupervisionInvoice.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    return [InvoiceOut.model_validate(i) for i in rows]


@router.post("/invoices/{invoice_id}/pay", response_model=InvoiceOut)
async def pay_invoice(invoice_id: int, db: DbDep, user: CurrentUser):
    """СБР-03: отметка оплаты начисления надзора + фиксация поступления."""
    inv = await db.get(SupervisionInvoice, invoice_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Начисление не найдено")
    if inv.status == InvoiceStatus.PAID.value:
        raise HTTPException(status_code=400, detail="Уже оплачено")
    inv.status = InvoiceStatus.PAID.value
    inv.paid_at = datetime.utcnow()
    inv.confirmed_by_id = user.id
    db.add(
        Payment(
            kind=PaymentKind.SUPERVISION.value,
            method="cash",
            supervision_id=inv.supervision_id,
            invoice_id=inv.id,
            amount=float(inv.amount),
            paid_on=date.today(),
            confirmed_by_id=user.id,
            created_by_id=user.id,
            comment=f"Оплата надзора за {inv.period_month:02d}.{inv.period_year}",
        )
    )
    await db.commit()
    await db.refresh(inv)
    return InvoiceOut.model_validate(inv)


@router.post("/run-billing", dependencies=[Depends(_manage)])
async def run_billing(db: DbDep):
    """СБР-02: прогон помесячного начисления по всем активным объектам + просрочки."""
    return await billing.run_monthly_billing(db)


# ---------- Импорт существующих объектов (~47) ----------
@router.post("/import", dependencies=[Depends(_manage)])
async def import_objects(db: DbDep, file: UploadFile = File(...)):
    data = await file.read()
    try:
        rows = importer.parse_file(file.filename or "", data)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Не удалось прочитать файл: {exc}")
    if not rows:
        raise HTTPException(status_code=400, detail="В файле не найдено объектов")

    cities = {c.name.lower(): c.id for c in (await db.execute(select(City))).scalars().all()}
    created = 0
    for r in rows:
        city_id = None
        city_name = (r.get("city") or "").strip()
        if city_name:
            city_id = cities.get(city_name.lower())
            if not city_id:
                c = City(name=city_name)
                db.add(c)
                await db.flush()
                cities[city_name.lower()] = c.id
                city_id = c.id
        code = await project_service.next_code(db, SupervisionObject, "SUP")
        sup = SupervisionObject(
            code=code,
            developer_name=r["developer_name"],
            developer_phone=r.get("developer_phone"),
            address=r.get("address"),
            city_id=city_id,
            supervision_amount=r.get("supervision_amount", 0),
            visit_frequency=r.get("visit_frequency", 1),
            current_stage=r.get("current_stage", "foundation"),
            status=SupervisionStatus.ACTIVE.value,
            imported=True,
            started_on=date.today(),
        )
        db.add(sup)
        await db.flush()
        await billing.ensure_supervision_invoices(db, sup)
        created += 1
    await db.commit()
    return {"imported": created}


# ---------- CRUD объектов надзора ----------
@router.get("", response_model=list[SupervisionListOut])
async def list_supervision(db: DbDep, user: CurrentUser, status: str | None = Query(None)):
    stmt = select(SupervisionObject).order_by(SupervisionObject.created_at.desc())
    if status:
        stmt = stmt.where(SupervisionObject.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    return [SupervisionListOut.model_validate(o) for o in rows]


@router.post("", response_model=SupervisionOut, status_code=201, dependencies=[Depends(_manage)])
async def create_supervision(data: SupervisionCreate, db: DbDep):
    code = await project_service.next_code(db, SupervisionObject, "SUP")
    obj = SupervisionObject(
        code=code, status=SupervisionStatus.ACTIVE.value, started_on=date.today(), **data.model_dump()
    )
    db.add(obj)
    await db.flush()
    await billing.ensure_supervision_invoices(db, obj)
    await db.commit()
    await db.refresh(obj)
    return SupervisionOut.model_validate(obj)


@router.get("/{sup_id}", response_model=SupervisionOut)
async def get_supervision(sup_id: int, db: DbDep, user: CurrentUser):
    obj = await _load(db, sup_id)
    # догенерируем начисления до текущего месяца при открытии карточки
    await billing.ensure_supervision_invoices(db, obj)
    await db.commit()
    await db.refresh(obj)
    return SupervisionOut.model_validate(obj)


@router.patch("/{sup_id}", response_model=SupervisionOut)
async def update_supervision(sup_id: int, data: SupervisionUpdate, db: DbDep, user: CurrentUser):
    obj = await _load(db, sup_id)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    await db.commit()
    await db.refresh(obj)
    return SupervisionOut.model_validate(obj)


@router.post("/{sup_id}/ensure-invoices", response_model=SupervisionOut)
async def ensure_invoices(sup_id: int, db: DbDep, user: CurrentUser):
    obj = await _load(db, sup_id)
    await billing.ensure_supervision_invoices(db, obj)
    await db.commit()
    await db.refresh(obj)
    return SupervisionOut.model_validate(obj)
