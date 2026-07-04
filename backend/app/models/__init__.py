"""Единая точка импорта моделей, чтобы Base.metadata видел все таблицы."""

from .base import Base, TimestampMixin
from .core import City, ProjectObject, Section, SystemSetting, Tariff, User
from .design import (
    AdditionalService,
    Approval,
    Brief,
    Contract,
    Lead,
    PaymentPlanItem,
    Project,
    ProjectStage,
    Task,
)
from .finance import Expense, KpiPlaceholder, Payment
from .misc import Attachment, Reminder
from .supervision import SiteVisit, SupervisionInvoice, SupervisionObject

__all__ = [
    "Base",
    "TimestampMixin",
    "User",
    "City",
    "ProjectObject",
    "Tariff",
    "Section",
    "SystemSetting",
    "Lead",
    "Brief",
    "Contract",
    "PaymentPlanItem",
    "Project",
    "ProjectStage",
    "Task",
    "Approval",
    "AdditionalService",
    "SupervisionObject",
    "SiteVisit",
    "SupervisionInvoice",
    "Payment",
    "Expense",
    "KpiPlaceholder",
    "Attachment",
    "Reminder",
]
