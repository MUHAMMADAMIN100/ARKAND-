from datetime import date, datetime

from pydantic import BaseModel, ConfigDict


# ---------- Этапы ----------
class StageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    type: str
    order: int
    due_date: date | None = None
    status: str
    started_at: datetime | None = None
    done_at: datetime | None = None


class StageUpdate(BaseModel):
    due_date: date | None = None
    status: str | None = None


# ---------- Задачи ----------
class TaskCreate(BaseModel):
    project_id: int
    title: str
    description: str | None = None
    stage_id: int | None = None
    assignee_id: int | None = None
    assignee_role: str | None = None
    due_date: date | None = None


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    assignee_id: int | None = None
    assignee_role: str | None = None
    due_date: date | None = None
    status: str | None = None


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    stage_id: int | None = None
    title: str
    description: str | None = None
    assignee_id: int | None = None
    assignee_role: str | None = None
    due_date: date | None = None
    status: str
    created_by_id: int | None = None
    created_at: datetime | None = None


# ---------- Согласование ----------
class ApprovalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    stage_id: int | None = None
    subject: str
    client_approved: bool
    client_approved_at: datetime | None = None
    management_approved: bool
    management_approved_at: datetime | None = None
    fully_approved: bool


class ApprovalCreate(BaseModel):
    subject: str = "Финальный эскиз"
    stage_id: int | None = None


class ApprovalAct(BaseModel):
    side: str  # client | management
    approved: bool = True


# ---------- Доп. услуги ----------
class AdditionalIn(BaseModel):
    type: str = "revision"
    title: str
    description: str | None = None
    price: float | None = None
    area: float | None = None
    performer_id: int | None = None


class AdditionalUpdate(BaseModel):
    type: str | None = None
    title: str | None = None
    description: str | None = None
    price: float | None = None
    area: float | None = None
    performer_id: int | None = None
    is_paid: bool | None = None


class AdditionalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    project_id: int
    type: str
    title: str
    description: str | None = None
    price: float
    area: float | None = None
    performer_id: int | None = None
    is_paid: bool
    created_at: datetime | None = None


# ---------- Договор + график ----------
class PlanItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    contract_id: int
    order: int
    percent: float
    amount: float
    due_date: date | None = None
    status: str
    paid_at: datetime | None = None


class ContractOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    number: str
    lead_id: int | None = None
    project_id: int | None = None
    client_name: str
    date: date
    total_amount: float
    schedule_scheme: list
    signed: bool
    items: list[PlanItemOut] = []


class ContractCreate(BaseModel):
    lead_id: int
    schedule_scheme: list[float] | None = None  # напр. [50,30,20]; по умолчанию из настроек
    first_due_date: date | None = None
    interval_days: int = 30


class PlanItemDates(BaseModel):
    dates: dict[int, date]  # order -> due_date


# ---------- Проект ----------
class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    lead_id: int | None = None
    client_name: str
    client_phone: str | None = None
    object_id: int | None = None
    city_id: int | None = None
    address: str | None = None
    category: str
    amount: float
    deadline: date | None = None
    status: str
    chief_id: int | None = None
    stages: list[StageOut] = []
    tasks: list[TaskOut] = []
    created_at: datetime | None = None


class ProjectListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    client_name: str
    category: str
    amount: float
    deadline: date | None = None
    status: str
    city_id: int | None = None
    created_at: datetime | None = None


class ProjectCreate(BaseModel):
    """Создание проекта напрямую (обычно проект создаётся из договора)."""
    client_name: str
    client_phone: str | None = None
    category: str
    amount: float = 0
    city_id: int | None = None
    address: str | None = None
    deadline: date | None = None
    chief_id: int | None = None
    lead_id: int | None = None


class ProjectUpdate(BaseModel):
    client_name: str | None = None
    client_phone: str | None = None
    category: str | None = None
    amount: float | None = None
    city_id: int | None = None
    address: str | None = None
    deadline: date | None = None
    status: str | None = None
    chief_id: int | None = None
