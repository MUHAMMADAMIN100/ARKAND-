from datetime import date as date_
from datetime import datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, TimestampMixin


class SupervisionObject(Base, TimestampMixin):
    """
    НАД: объект на авторском надзоре.
    Создаётся авто при продаже эскиза (НАД-01) либо импортируется (~47 существующих).
    """

    __tablename__ = "supervision_objects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)

    developer_name: Mapped[str] = mapped_column(String(200), nullable=False)  # застройщик
    developer_phone: Mapped[str | None] = mapped_column(String(40), nullable=True)

    project_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # привязанный эскиз/проект (НАД-05)
    object_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    city_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)

    supervision_amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)  # СБР-01, помесячно
    visit_frequency: Mapped[int] = mapped_column(Integer, nullable=False, default=1)  # НАД-03: 1–3 раза/нед
    current_stage: Mapped[str] = mapped_column(String(30), nullable=False, default="foundation")  # НАД-04
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    imported: Mapped[bool] = mapped_column(Boolean, default=False)

    manager_id: Mapped[int | None] = mapped_column(Integer, nullable=True)  # менеджер обхода
    started_on: Mapped[date_ | None] = mapped_column(Date, nullable=True, default=date_.today)

    visits: Mapped[list["SiteVisit"]] = relationship(
        back_populates="supervision", cascade="all, delete-orphan", lazy="selectin",
        order_by="SiteVisit.date.desc()"
    )
    invoices: Mapped[list["SupervisionInvoice"]] = relationship(
        back_populates="supervision", cascade="all, delete-orphan", lazy="selectin",
        order_by="SupervisionInvoice.period_year, SupervisionInvoice.period_month"
    )


class SiteVisit(Base, TimestampMixin):
    """ОБХ: обход объекта надзора — фото, отчёт, стадия, подтверждение этапа (ворота)."""

    __tablename__ = "site_visits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    supervision_id: Mapped[int] = mapped_column(
        ForeignKey("supervision_objects.id"), nullable=False, index=True
    )
    date: Mapped[date_] = mapped_column(Date, nullable=False, default=date_.today)  # ОБХ-01
    manager_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    manager_name: Mapped[str | None] = mapped_column(String(160), nullable=True)

    photos: Mapped[list] = mapped_column(JSON, nullable=False, default=list)  # ОБХ-02: пути к фото
    report: Mapped[str | None] = mapped_column(Text, nullable=True)          # ОБХ-03
    construction_stage: Mapped[str | None] = mapped_column(String(30), nullable=True)

    # ОБХ-04/05: подтверждение этапа = «построено по проекту» = ворота для продолжения стройки
    stage_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    supervision: Mapped["SupervisionObject"] = relationship(back_populates="visits")


class SupervisionInvoice(Base, TimestampMixin):
    """СБР-02: помесячное начисление оплаты за надзор + статус долга/просрочки."""

    __tablename__ = "supervision_invoices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    supervision_id: Mapped[int] = mapped_column(
        ForeignKey("supervision_objects.id"), nullable=False, index=True
    )
    period_year: Mapped[int] = mapped_column(Integer, nullable=False)
    period_month: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    due_date: Mapped[date_ | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="due")
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    confirmed_by_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    supervision: Mapped["SupervisionObject"] = relationship(back_populates="invoices")
