from datetime import date

from sqlalchemy import Boolean, Date, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin


class Payment(Base, TimestampMixin):
    """
    ФИН: фактическое поступление в финконтуре проектной (внутренний учёт нашего модуля).
    Может относиться к договору, доп. услуге или надзору.
    """

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(String(20), nullable=False, default="contract")
    method: Mapped[str] = mapped_column(String(20), nullable=False, default="cash")

    project_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    supervision_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    plan_item_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    invoice_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    additional_service_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    paid_on: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)
    comment: Mapped[str | None] = mapped_column(String(400), nullable=True)

    confirmed_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # подтверждение «бухгалтерией»
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)


class Expense(Base, TimestampMixin):
    """
    Расход кассы проектной. Крупные расходы (выше порога) требуют согласования владельцев
    (ХОЛ-20…24) — упрощённая локальная реализация цифрового одобрения внутри модуля.
    """

    __tablename__ = "expenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str | None] = mapped_column(String(80), nullable=True)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    method: Mapped[str] = mapped_column(String(20), nullable=False, default="cash")
    spent_on: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="approved_auto")
    # Цифровое одобрение (добро/нет): {"<owner_id>": true/false}
    votes: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)


class KpiPlaceholder(Base, TimestampMixin):
    """
    ХОЛ-40 / ВЛД-30: место под KPI. Метрики уточняются на опыте — храним заглушки,
    авторасчёт подключается по мере готовности метрик.
    """

    __tablename__ = "kpi_placeholders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scope: Mapped[str] = mapped_column(String(40), nullable=False, default="role")  # role / owner
    subject: Mapped[str] = mapped_column(String(80), nullable=False)  # роль или владелец
    metric: Mapped[str] = mapped_column(String(160), nullable=False)
    value: Mapped[float | None] = mapped_column(Numeric(14, 2), nullable=True)
    unit: Mapped[str | None] = mapped_column(String(40), nullable=True)
    auto: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
