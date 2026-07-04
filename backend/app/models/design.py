from datetime import date as date_
from datetime import datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, TimestampMixin


class Lead(Base, TimestampMixin):
    """ЗАЯ: заявка клиента, регистрируется на первой встрече (обязательно по закону РТ)."""

    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    client_name: Mapped[str] = mapped_column(String(200), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), nullable=False)
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)

    # Характеристики будущего объекта (ЗАЯ-02)
    city_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str | None] = mapped_column(String(40), nullable=True)
    area: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)
    floors: Mapped[int | None] = mapped_column(Integer, nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="inquiry", index=True)
    reject_reason: Mapped[str | None] = mapped_column(String(400), nullable=True)  # ЗАЯ-04

    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    brief: Mapped["Brief | None"] = relationship(
        back_populates="lead", uselist=False, cascade="all, delete-orphan", lazy="selectin"
    )


class Brief(Base, TimestampMixin):
    """БРФ: бриф внутри системы + автоподсчёт стоимости (защита от торга)."""

    __tablename__ = "briefs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lead_id: Mapped[int] = mapped_column(ForeignKey("leads.id"), nullable=False, unique=True)

    category: Mapped[str] = mapped_column(String(40), nullable=False)
    area: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    floors: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    section_ids: Mapped[list] = mapped_column(JSON, nullable=False, default=list)  # набор разделов

    tariff_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    pricing_type: Mapped[str] = mapped_column(String(20), nullable=False, default="fixed")

    # Снимок расчёта (БРФ-07: что клиент хотел изначально)
    computed_price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    manual_price: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)  # индивидуальная
    price_breakdown: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)

    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    lead: Mapped["Lead"] = relationship(back_populates="brief")

    @property
    def final_price(self) -> float:
        return float(self.manual_price) if self.manual_price is not None else float(self.computed_price)


class Project(Base, TimestampMixin):
    """ПРО: карточка проекта. Создаётся после договора/предоплаты (ДОГ-06)."""

    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    lead_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    client_name: Mapped[str] = mapped_column(String(200), nullable=False)
    client_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)

    object_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # ПРО-06 (скрыто)
    city_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)

    category: Mapped[str] = mapped_column(String(40), nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)  # основная сумма
    deadline: Mapped[date_ | None] = mapped_column(Date, nullable=True)  # общий дедлайн
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="in_work", index=True)

    chief_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # руководитель проекта

    stages: Mapped[list["ProjectStage"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", lazy="selectin", order_by="ProjectStage.order"
    )
    tasks: Mapped[list["Task"]] = relationship(
        back_populates="project", cascade="all, delete-orphan", lazy="selectin"
    )


class ProjectStage(Base, TimestampMixin):
    """ПРО-04 / ЗАД-03: этапы проекта с последовательностью и статусами."""

    __tablename__ = "project_stages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(40), nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    due_date: Mapped[date_ | None] = mapped_column(Date, nullable=True)  # срок на этап (ПРО-02)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="locked")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    done_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    project: Mapped["Project"] = relationship(back_populates="stages")


class Task(Base, TimestampMixin):
    """ЗАД: задача исполнителю. Задача уходит точно ответственному (ЗАД-05)."""

    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    stage_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    assignee_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    assignee_role: Mapped[str | None] = mapped_column(String(40), nullable=True)
    due_date: Mapped[date_ | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="todo", index=True)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    project: Mapped["Project"] = relationship(back_populates="tasks")


class Approval(Base, TimestampMixin):
    """СОГ: двустороннее согласование эскиза (заказчик + руководство)."""

    __tablename__ = "approvals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    stage_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    subject: Mapped[str] = mapped_column(String(160), nullable=False, default="Финальный эскиз")

    client_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    client_approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    management_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    management_approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    management_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    @property
    def fully_approved(self) -> bool:
        return self.client_approved and self.management_approved


class Contract(Base, TimestampMixin):
    """ДОГ: договор + автоформирование документов + график оплаты."""

    __tablename__ = "contracts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    number: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    lead_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    project_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    client_name: Mapped[str] = mapped_column(String(200), nullable=False)
    date: Mapped[date_] = mapped_column(Date, nullable=False, default=date_.today)
    total_amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    schedule_scheme: Mapped[list] = mapped_column(JSON, nullable=False, default=list)  # напр. [50,30,20]
    signed: Mapped[bool] = mapped_column(Boolean, default=False)

    items: Mapped[list["PaymentPlanItem"]] = relationship(
        back_populates="contract", cascade="all, delete-orphan", lazy="selectin", order_by="PaymentPlanItem.order"
    )


class PaymentPlanItem(Base, TimestampMixin):
    """ДОГ-03: элемент графика оплаты (доля, дата, сумма, статус)."""

    __tablename__ = "payment_plan_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    contract_id: Mapped[int] = mapped_column(ForeignKey("contracts.id"), nullable=False, index=True)
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    percent: Mapped[float] = mapped_column(Numeric(6, 2), nullable=False, default=0)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    due_date: Mapped[date_ | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    confirmed_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # ДОГ-05

    contract: Mapped["Contract"] = relationship(back_populates="items")


class AdditionalService(Base, TimestampMixin):
    """
    ДОП: доп. услуги (геодезия ДОП-01) и платные доработки после согласования (ДОП-03).
    Учитываются отдельно от основной стоимости проекта (ДОП-05).
    """

    __tablename__ = "additional_services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(20), nullable=False, default="revision")
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    area: Mapped[float | None] = mapped_column(Numeric(12, 2), nullable=True)  # для геодезии
    performer_id: Mapped[int | None] = mapped_column(Integer, nullable=True)   # Хушбахт для геодезии
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
