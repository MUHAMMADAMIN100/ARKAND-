from datetime import date

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Expense, Payment, PaymentPlanItem, SupervisionInvoice, User
from ..models.enums import (
    ExpenseStatus,
    InvoiceStatus,
    PaymentItemStatus,
    PaymentKind,
    Role,
)
from ..schemas.finance import (
    ExpenseCreate,
    ExpenseOut,
    ExpenseVote,
    FinanceSummary,
    PaymentCreate,
    PaymentOut,
)
from ..services import settings_service

router = APIRouter()


async def _owner_ids(db) -> list[int]:
    ids = await settings_service.get_owner_ids(db)
    if ids:
        return ids
    rows = (await db.execute(select(User).where(User.role == Role.OWNER.value))).scalars().all()
    return [u.id for u in rows]


# ---------- Поступления ----------
@router.get("/payments", response_model=list[PaymentOut])
async def list_payments(
    db: DbDep,
    user: CurrentUser,
    project_id: int | None = Query(None),
    supervision_id: int | None = Query(None),
    kind: str | None = Query(None),
):
    stmt = select(Payment).order_by(Payment.paid_on.desc(), Payment.id.desc())
    if project_id:
        stmt = stmt.where(Payment.project_id == project_id)
    if supervision_id:
        stmt = stmt.where(Payment.supervision_id == supervision_id)
    if kind:
        stmt = stmt.where(Payment.kind == kind)
    rows = (await db.execute(stmt)).scalars().all()
    return [PaymentOut.model_validate(p) for p in rows]


@router.post("/payments", response_model=PaymentOut, status_code=201)
async def create_payment(data: PaymentCreate, db: DbDep, user: CurrentUser):
    """ФИН-02: фиксация фактического поступления, подтверждение оплаты."""
    payment = Payment(
        **data.model_dump(exclude={"paid_on"}),
        paid_on=data.paid_on or date.today(),
        confirmed_by_id=user.id,
        created_by_id=user.id,
    )
    db.add(payment)

    # если платёж относится к элементу графика — закрываем его
    if data.plan_item_id:
        item = await db.get(PaymentPlanItem, data.plan_item_id)
        if item and item.status != PaymentItemStatus.PAID.value:
            item.status = PaymentItemStatus.PAID.value
            item.confirmed_by_id = user.id
    if data.invoice_id:
        inv = await db.get(SupervisionInvoice, data.invoice_id)
        if inv and inv.status != InvoiceStatus.PAID.value:
            inv.status = InvoiceStatus.PAID.value
            inv.confirmed_by_id = user.id

    await db.commit()
    await db.refresh(payment)
    return PaymentOut.model_validate(payment)


# ---------- Расходы + согласование (ХОЛ-20…24) ----------
@router.get("/expenses", response_model=list[ExpenseOut])
async def list_expenses(db: DbDep, user: CurrentUser, status: str | None = Query(None)):
    stmt = select(Expense).order_by(Expense.spent_on.desc(), Expense.id.desc())
    if status:
        stmt = stmt.where(Expense.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    return [ExpenseOut.model_validate(e) for e in rows]


@router.post("/expenses", response_model=ExpenseOut, status_code=201)
async def create_expense(data: ExpenseCreate, db: DbDep, user: CurrentUser):
    """
    Крупный расход (≥ порога) уходит на согласование владельцам (ХОЛ-22),
    мелкий — проводится сразу в пределах лимита (ХОЛ-24).
    """
    threshold = await settings_service.get_int(db, "large_expense_threshold", 20000)
    owners = await _owner_ids(db)
    is_large = float(data.amount) >= threshold and bool(owners)

    expense = Expense(
        title=data.title,
        category=data.category,
        amount=data.amount,
        method=data.method,
        spent_on=data.spent_on or date.today(),
        comment=data.comment,
        status=ExpenseStatus.PENDING.value if is_large else ExpenseStatus.APPROVED_AUTO.value,
        votes={},
        created_by_id=user.id,
    )
    db.add(expense)
    await db.commit()
    await db.refresh(expense)
    return ExpenseOut.model_validate(expense)


@router.post("/expenses/{expense_id}/vote", response_model=ExpenseOut)
async def vote_expense(expense_id: int, data: ExpenseVote, db: DbDep, user: CurrentUser):
    """ХОЛ-23: простое цифровое одобрение (добро/нет). Проводится при согласии всех владельцев."""
    if user.role != Role.OWNER.value:
        raise HTTPException(status_code=403, detail="Голосовать может только владелец")
    expense = await db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Расход не найден")
    if expense.status not in {ExpenseStatus.PENDING.value}:
        raise HTTPException(status_code=400, detail="Расход не на согласовании")

    votes = dict(expense.votes or {})
    votes[str(user.id)] = data.approve
    expense.votes = votes

    owners = await _owner_ids(db)
    if any(v is False for v in votes.values()):
        expense.status = ExpenseStatus.REJECTED.value
    elif owners and all(votes.get(str(oid)) is True for oid in owners):
        expense.status = ExpenseStatus.APPROVED.value

    await db.commit()
    await db.refresh(expense)
    return ExpenseOut.model_validate(expense)


# ---------- Сводка (ФИН-03 / ФНС-04) ----------
@router.get("/summary", response_model=FinanceSummary)
async def summary(db: DbDep, user: CurrentUser):
    payments = (await db.execute(select(Payment))).scalars().all()
    income_contract = sum(float(p.amount) for p in payments if p.kind == PaymentKind.CONTRACT.value)
    income_additional = sum(float(p.amount) for p in payments if p.kind == PaymentKind.ADDITIONAL.value)
    income_supervision = sum(float(p.amount) for p in payments if p.kind == PaymentKind.SUPERVISION.value)
    income_total = income_contract + income_additional + income_supervision

    expenses = (await db.execute(select(Expense))).scalars().all()
    expense_total = sum(
        float(e.amount)
        for e in expenses
        if e.status in {ExpenseStatus.APPROVED.value, ExpenseStatus.APPROVED_AUTO.value}
    )

    items = (await db.execute(select(PaymentPlanItem))).scalars().all()
    receivables_contract = sum(
        float(i.amount) for i in items if i.status in {PaymentItemStatus.PENDING.value, PaymentItemStatus.OVERDUE.value}
    )
    invoices = (await db.execute(select(SupervisionInvoice))).scalars().all()
    receivables_supervision = sum(
        float(i.amount) for i in invoices if i.status in {InvoiceStatus.DUE.value, InvoiceStatus.OVERDUE.value}
    )

    return FinanceSummary(
        income_total=round(income_total, 2),
        income_contract=round(income_contract, 2),
        income_additional=round(income_additional, 2),
        income_supervision=round(income_supervision, 2),
        expense_total=round(expense_total, 2),
        profit=round(income_total - expense_total, 2),
        receivables_contract=round(receivables_contract, 2),
        receivables_supervision=round(receivables_supervision, 2),
    )
