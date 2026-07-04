from sqlalchemy import Boolean, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, TimestampMixin


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    position: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class City(Base, TimestampMixin):
    """Справочник городов — часть сквозного измерения «объект/город» (ХОЛ-06)."""

    __tablename__ = "cities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)


class ProjectObject(Base, TimestampMixin):
    """Объект — сквозная сущность «объект/город». Привязка к проекту авто и скрыта (ПРО-06)."""

    __tablename__ = "objects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    city_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Tariff(Base, TimestampMixin):
    """
    БРФ-05: тарифы ценообразования по типу объекта.
    Итоговая цена = base_price + price_per_m2 * площадь * коэф. этажности + сумма разделов.
    Для individual — base_price используется как ориентир, финальная сумма правится вручную.
    """

    __tablename__ = "tariffs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    category: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    pricing_type: Mapped[str] = mapped_column(String(20), nullable=False, default="fixed")
    base_price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    price_per_m2: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    floor_coef: Mapped[float] = mapped_column(Numeric(6, 3), nullable=False, default=1)  # надбавка за этаж
    geodesy_price_per_m2: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)  # ДОП-02
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Section(Base, TimestampMixin):
    """Справочник разделов проекта (БРФ-03: набор разделов, влияет на стоимость)."""

    __tablename__ = "sections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    price: Mapped[float] = mapped_column(Numeric(14, 2), nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class SystemSetting(Base, TimestampMixin):
    """
    Настраиваемые параметры (ключ-значение в JSON-строке).
    Хранит: график оплаты 50/30/20 (ДОГ-03, настраивается), порог крупного расхода,
    лимит кассы проектной, реквизиты ООО для документов.
    """

    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    key: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    value: Mapped[str] = mapped_column(String(2000), nullable=False, default="")
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
