from enum import Enum


class Role(str, Enum):
    """Роли системы проектной компании (Часть 2 ТЗ, раздел 5) + общие роли холдинга."""

    OWNER = "owner"                       # Довуд — владелец зоны «Проектная»
    ADMIN = "admin"                       # Администратор системы (ХОЛ-12)
    CHIEF_ARCHITECT = "chief_architect"   # Гл. архитектор / руководитель проекта
    ARCHITECT = "architect"               # Архитектор
    GEN_PLANNER = "gen_planner"           # Ген. планист
    STRUCTURAL = "structural"             # Конструктор
    ADJACENT = "adjacent"                 # Смежные разделы
    GEODESY = "geodesy"                   # Хушбахт — геодезия/топосъёмка
    SURVEY_MANAGER = "survey_manager"     # Менеджер обхода (авторский надзор)
    COLLECTION_MANAGER = "collection_manager"  # Менеджер сбора оплат надзора
    CASHIER = "cashier"                   # Кассир проектной


# Роли-исполнители разделов проекта (для распределения задач ЗАД-02)
EXECUTOR_ROLES = [Role.ARCHITECT, Role.GEN_PLANNER, Role.STRUCTURAL, Role.ADJACENT, Role.GEODESY]

# Роли руководства (согласование, распределение задач, полный доступ к проектной)
MANAGEMENT_ROLES = [Role.OWNER, Role.ADMIN, Role.CHIEF_ARCHITECT]


class LeadStatus(str, Enum):
    """ЗАЯ-03: обращение → бриф → договор / отказ."""

    INQUIRY = "inquiry"     # обращение
    BRIEF = "brief"         # заполнен бриф
    CONTRACT = "contract"   # дошёл до договора
    REJECTED = "rejected"   # отказ


class ObjectCategory(str, Enum):
    """БРФ-02: категория объекта."""

    PRIVATE_HOUSE = "private_house"       # частный дом
    COTTAGE = "cottage"                   # коттедж
    MULTI_STOREY = "multi_storey"         # многоэтажное
    COMMERCIAL_SIMPLE = "commercial_simple"   # коммерческое (простое)
    COMMERCIAL_COMPLEX = "commercial_complex" # коммерческое (сложное)


class TariffType(str, Enum):
    """БРФ-05: фиксированная или индивидуальная цена."""

    FIXED = "fixed"
    INDIVIDUAL = "individual"


class ProjectStatus(str, Enum):
    """ПРО-03."""

    IN_WORK = "in_work"           # в работе
    ON_APPROVAL = "on_approval"   # на согласовании
    DONE = "done"                 # сдан


class StageType(str, Enum):
    """ПРО-04: этапы проекта в правильном порядке."""

    MASTER_PLAN = "master_plan"               # генплан
    LOCATION_PLAN = "location_plan"           # план местоположения
    SKETCH = "sketch"                         # эскизный проект
    PLANNING = "planning"                     # планировочные решения
    STRUCTURAL = "structural"                 # конструктив
    ADJACENT = "adjacent"                     # смежные разделы
    EXPERTISE = "expertise"                   # экспертиза
    SUPERVISION_HANDOVER = "supervision_handover"  # наблюдение и сдача


STAGE_ORDER = [
    StageType.MASTER_PLAN,
    StageType.LOCATION_PLAN,
    StageType.SKETCH,
    StageType.PLANNING,
    StageType.STRUCTURAL,
    StageType.ADJACENT,
    StageType.EXPERTISE,
    StageType.SUPERVISION_HANDOVER,
]

STAGE_LABELS = {
    StageType.MASTER_PLAN: "Генплан",
    StageType.LOCATION_PLAN: "План местоположения",
    StageType.SKETCH: "Эскизный проект",
    StageType.PLANNING: "Планировочные решения",
    StageType.STRUCTURAL: "Конструктив",
    StageType.ADJACENT: "Смежные разделы",
    StageType.EXPERTISE: "Экспертиза",
    StageType.SUPERVISION_HANDOVER: "Наблюдение и сдача",
}


class StageStatus(str, Enum):
    LOCKED = "locked"           # заблокирован (ждёт предыдущий/согласование)
    IN_WORK = "in_work"
    ON_APPROVAL = "on_approval"
    DONE = "done"


class TaskStatus(str, Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"


class PaymentItemStatus(str, Enum):
    PENDING = "pending"     # ожидает оплаты
    PAID = "paid"           # оплачено и подтверждено
    OVERDUE = "overdue"     # просрочено


class AdditionalServiceType(str, Enum):
    """ДОП: геодезия и платные доработки."""

    GEODESY = "geodesy"       # геодезия/топосъёмка (ДОП-01)
    REVISION = "revision"     # платная доработка после согласования (ДОП-03)
    OTHER = "other"


class SupervisionStatus(str, Enum):
    ACTIVE = "active"       # на надзоре
    PAUSED = "paused"
    FINISHED = "finished"   # стройка завершена


class ConstructionStage(str, Enum):
    """НАД-04 / ОБХ-03: текущая стадия стройки."""

    FOUNDATION = "foundation"   # фундамент
    FRAME = "frame"             # каркас
    ROOF = "roof"               # кровля
    FACADE = "facade"           # фасад
    FINISHING = "finishing"     # отделка
    DONE = "done"               # завершено


CONSTRUCTION_STAGE_LABELS = {
    ConstructionStage.FOUNDATION: "Фундамент",
    ConstructionStage.FRAME: "Каркас",
    ConstructionStage.ROOF: "Кровля",
    ConstructionStage.FACADE: "Фасад",
    ConstructionStage.FINISHING: "Отделка",
    ConstructionStage.DONE: "Завершено",
}


class InvoiceStatus(str, Enum):
    DUE = "due"           # начислено, ожидает оплаты
    PAID = "paid"         # оплачено
    OVERDUE = "overdue"   # просрочено


class PaymentKind(str, Enum):
    """Тип поступления в финконтуре проекта."""

    CONTRACT = "contract"       # оплата по договору (50/30/20)
    ADDITIONAL = "additional"   # доп. услуги
    SUPERVISION = "supervision" # оплата авторского надзора


class PaymentMethod(str, Enum):
    CASH = "cash"           # наличные (касса)
    TRANSFER = "transfer"   # перевод


class ExpenseStatus(str, Enum):
    """ХОЛ-20…24: согласование крупных расходов."""

    APPROVED_AUTO = "approved_auto"   # в пределах лимита — без запроса владельцев
    PENDING = "pending"               # ожидает согласия владельцев
    APPROVED = "approved"             # согласовано всеми
    REJECTED = "rejected"             # отклонено
