from datetime import date as date_
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class VisitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    supervision_id: int
    date: date_
    manager_id: int | None = None
    manager_name: str | None = None
    photos: list
    report: str | None = None
    construction_stage: str | None = None
    stage_confirmed: bool
    confirmed_at: datetime | None = None
    created_at: datetime | None = None


class VisitCreate(BaseModel):
    date: date_ | None = None
    report: str | None = None
    construction_stage: str | None = None
    photos: list[str] = []
    stage_confirmed: bool = False


class VisitUpdate(BaseModel):
    report: str | None = None
    construction_stage: str | None = None
    photos: list[str] | None = None
    stage_confirmed: bool | None = None


class InvoiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    supervision_id: int
    period_year: int
    period_month: int
    amount: float
    due_date: date_ | None = None
    status: str
    paid_at: datetime | None = None


class SupervisionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    developer_name: str
    developer_phone: str | None = None
    project_id: int | None = None
    object_id: int | None = None
    city_id: int | None = None
    address: str | None = None
    supervision_amount: float
    visit_frequency: int
    current_stage: str
    status: str
    imported: bool
    manager_id: int | None = None
    started_on: date_ | None = None
    visits: list[VisitOut] = []
    invoices: list[InvoiceOut] = []
    created_at: datetime | None = None


class SupervisionListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    developer_name: str
    address: str | None = None
    city_id: int | None = None
    supervision_amount: float
    current_stage: str
    status: str
    manager_id: int | None = None


class SupervisionCreate(BaseModel):
    developer_name: str
    developer_phone: str | None = None
    project_id: int | None = None
    city_id: int | None = None
    address: str | None = None
    supervision_amount: float = 0
    visit_frequency: int = 1
    current_stage: str = "foundation"
    manager_id: int | None = None


class SupervisionUpdate(BaseModel):
    developer_name: str | None = None
    developer_phone: str | None = None
    supervision_amount: float | None = None
    visit_frequency: int | None = None
    current_stage: str | None = None
    status: str | None = None
    manager_id: int | None = None
    address: str | None = None
    city_id: int | None = None
