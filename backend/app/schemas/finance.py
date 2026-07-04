from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    method: str
    project_id: int | None = None
    supervision_id: int | None = None
    plan_item_id: int | None = None
    invoice_id: int | None = None
    additional_service_id: int | None = None
    amount: float
    paid_on: date
    comment: str | None = None
    confirmed_by_id: int | None = None
    created_at: datetime | None = None


class PaymentCreate(BaseModel):
    kind: str = "contract"
    method: str = "cash"
    amount: float
    project_id: int | None = None
    supervision_id: int | None = None
    plan_item_id: int | None = None
    invoice_id: int | None = None
    additional_service_id: int | None = None
    paid_on: date | None = None
    comment: str | None = None


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    category: str | None = None
    amount: float
    method: str
    spent_on: date
    comment: str | None = None
    status: str
    votes: dict
    created_by_id: int | None = None
    created_at: datetime | None = None


class ExpenseCreate(BaseModel):
    title: str
    category: str | None = None
    amount: float
    method: str = "cash"
    spent_on: date | None = None
    comment: str | None = None


class ExpenseVote(BaseModel):
    approve: bool


class KpiOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    scope: str
    subject: str
    metric: str
    value: float | None = None
    unit: str | None = None
    auto: bool


class FinanceSummary(BaseModel):
    income_total: float
    income_contract: float
    income_additional: float
    income_supervision: float
    expense_total: float
    profit: float
    receivables_contract: float
    receivables_supervision: float
