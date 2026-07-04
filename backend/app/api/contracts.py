from datetime import date, datetime, timedelta

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Brief, Contract, Lead, PaymentPlanItem, Payment
from ..models.enums import LeadStatus, PaymentItemStatus, PaymentKind
from ..schemas.project import ContractCreate, ContractOut
from ..services import documents, project_service, settings_service

router = APIRouter()


async def _load(db, contract_id: int) -> Contract:
    c = await db.get(Contract, contract_id)
    if not c:
        raise HTTPException(status_code=404, detail="Договор не найден")
    return c


@router.get("", response_model=list[ContractOut])
async def list_contracts(db: DbDep, user: CurrentUser):
    rows = (await db.execute(select(Contract).order_by(Contract.date.desc()))).scalars().all()
    return [ContractOut.model_validate(c) for c in rows]


@router.post("", response_model=ContractOut, status_code=201)
async def create_contract(data: ContractCreate, db: DbDep, user: CurrentUser):
    """ДОГ-02/03: формирование договора по данным брифа + график оплаты."""
    lead = await db.get(Lead, data.lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    brief = (await db.execute(select(Brief).where(Brief.lead_id == lead.id))).scalar_one_or_none()
    if not brief:
        raise HTTPException(status_code=400, detail="Сначала заполните бриф по заявке")

    existing = (
        await db.execute(select(Contract).where(Contract.lead_id == lead.id))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Договор по этой заявке уже создан")

    total = brief.final_price
    scheme = data.schedule_scheme or await settings_service.get_scheme(db)
    scheme = [float(x) for x in scheme]
    if round(sum(scheme), 2) != 100.0:
        raise HTTPException(status_code=400, detail="Сумма долей графика должна быть 100%")

    number = await project_service.next_code(db, Contract, "ДГ", field="number")
    first_due = data.first_due_date or date.today()
    interval = data.interval_days or await settings_service.get_int(db, "payment_interval_days", 30)

    contract = Contract(
        number=number,
        lead_id=lead.id,
        client_name=lead.client_name,
        date=date.today(),
        total_amount=total,
        schedule_scheme=scheme,
    )
    db.add(contract)
    await db.flush()

    allocated = 0.0
    for i, pct in enumerate(scheme):
        amount = round(total * pct / 100, 2)
        if i == len(scheme) - 1:  # последний забирает остаток (защита от копеек)
            amount = round(total - allocated, 2)
        allocated += amount
        db.add(
            PaymentPlanItem(
                contract_id=contract.id,
                order=i,
                percent=pct,
                amount=amount,
                due_date=first_due + timedelta(days=interval * i),
                status=PaymentItemStatus.PENDING.value,
            )
        )

    lead.status = LeadStatus.CONTRACT.value
    await db.commit()
    await db.refresh(contract)
    return ContractOut.model_validate(contract)


@router.get("/{contract_id}", response_model=ContractOut)
async def get_contract(contract_id: int, db: DbDep, user: CurrentUser):
    return ContractOut.model_validate(await _load(db, contract_id))


@router.get("/by-lead/{lead_id}", response_model=ContractOut | None)
async def get_by_lead(lead_id: int, db: DbDep, user: CurrentUser):
    c = (await db.execute(select(Contract).where(Contract.lead_id == lead_id))).scalar_one_or_none()
    return ContractOut.model_validate(c) if c else None


@router.post("/{contract_id}/items/{item_id}/pay", response_model=ContractOut)
async def pay_item(contract_id: int, item_id: int, db: DbDep, user: CurrentUser):
    """ДОГ-05: подтверждение оплаты этапа графика + автозапуск проекта после предоплаты (ДОГ-06)."""
    contract = await _load(db, contract_id)
    item = await db.get(PaymentPlanItem, item_id)
    if not item or item.contract_id != contract.id:
        raise HTTPException(status_code=404, detail="Платёж не найден")
    if item.status == PaymentItemStatus.PAID.value:
        raise HTTPException(status_code=400, detail="Платёж уже подтверждён")

    item.status = PaymentItemStatus.PAID.value
    item.paid_at = datetime.utcnow()
    item.confirmed_by_id = user.id

    db.add(
        Payment(
            kind=PaymentKind.CONTRACT.value,
            method="transfer",
            project_id=contract.project_id,
            plan_item_id=item.id,
            amount=float(item.amount),
            paid_on=date.today(),
            confirmed_by_id=user.id,
            created_by_id=user.id,
            comment=f"Оплата по договору {contract.number}, платёж {item.order + 1}",
        )
    )

    # ДОГ-06: после первой (пред)оплаты запускаем проект
    if contract.project_id is None:
        lead = await db.get(Lead, contract.lead_id) if contract.lead_id else None
        brief = (
            (await db.execute(select(Brief).where(Brief.lead_id == contract.lead_id))).scalar_one_or_none()
            if contract.lead_id else None
        )
        project = await project_service.create_project_from_contract(db, contract, brief, lead)
        # привяжем последующие поступления к проекту
        payment = (
            await db.execute(
                select(Payment).where(Payment.plan_item_id == item.id)
            )
        ).scalar_one_or_none()
        if payment:
            payment.project_id = project.id

    await db.commit()
    await db.refresh(contract)
    return ContractOut.model_validate(contract)


@router.post("/{contract_id}/start-project", response_model=ContractOut)
async def start_project(contract_id: int, db: DbDep, user: CurrentUser):
    """Явный запуск проекта по договору (если не запущен автоматически)."""
    contract = await _load(db, contract_id)
    if contract.project_id is not None:
        return ContractOut.model_validate(contract)
    lead = await db.get(Lead, contract.lead_id) if contract.lead_id else None
    brief = (
        (await db.execute(select(Brief).where(Brief.lead_id == contract.lead_id))).scalar_one_or_none()
        if contract.lead_id else None
    )
    await project_service.create_project_from_contract(db, contract, brief, lead)
    await db.commit()
    await db.refresh(contract)
    return ContractOut.model_validate(contract)


# ---------- Документы (ДОГ-01) ----------
@router.get("/{contract_id}/documents/contract", response_class=HTMLResponse)
async def doc_contract(contract_id: int, db: DbDep, user: CurrentUser):
    contract = await _load(db, contract_id)
    brief = (
        (await db.execute(select(Brief).where(Brief.lead_id == contract.lead_id))).scalar_one_or_none()
        if contract.lead_id else None
    )
    return HTMLResponse(await documents.contract_html(db, contract, brief))


@router.get("/{contract_id}/documents/application", response_class=HTMLResponse)
async def doc_application(contract_id: int, db: DbDep, user: CurrentUser):
    contract = await _load(db, contract_id)
    lead = await db.get(Lead, contract.lead_id) if contract.lead_id else None
    if not lead:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    brief = (await db.execute(select(Brief).where(Brief.lead_id == lead.id))).scalar_one_or_none()
    return HTMLResponse(await documents.application_html(db, lead, brief))


@router.get("/{contract_id}/documents/letterhead", response_class=HTMLResponse)
async def doc_letterhead(contract_id: int, db: DbDep, user: CurrentUser):
    contract = await _load(db, contract_id)
    body = f"По договору № {contract.number} от {contract.date.strftime('%d.%m.%Y')} с заказчиком {contract.client_name}."
    return HTMLResponse(await documents.letterhead_html(db, "Фирменный бланк", body))
