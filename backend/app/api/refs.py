from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep, require_roles
from ..models import City, ProjectObject, Section, SystemSetting, Tariff
from ..models.enums import (
    CONSTRUCTION_STAGE_LABELS,
    STAGE_LABELS,
    STAGE_ORDER,
    AdditionalServiceType,
    ConstructionStage,
    LeadStatus,
    ObjectCategory,
    ProjectStatus,
    Role,
    StageStatus,
    TariffType,
    TaskStatus,
)
from ..schemas.reference import (
    CityCreate,
    CityOut,
    ObjectOut,
    SectionIn,
    SectionOut,
    SettingIn,
    SettingOut,
    TariffIn,
    TariffOut,
)
from ..services import settings_service

router = APIRouter()
_manage = require_roles(Role.ADMIN, Role.OWNER, Role.CHIEF_ARCHITECT)

CATEGORY_LABELS = {
    ObjectCategory.PRIVATE_HOUSE.value: "Частный дом",
    ObjectCategory.COTTAGE.value: "Коттедж",
    ObjectCategory.MULTI_STOREY.value: "Многоэтажное",
    ObjectCategory.COMMERCIAL_SIMPLE.value: "Коммерческое (простое)",
    ObjectCategory.COMMERCIAL_COMPLEX.value: "Коммерческое (сложное)",
}
ROLE_LABELS = {
    Role.OWNER.value: "Владелец (Довуд)",
    Role.ADMIN.value: "Администратор системы",
    Role.CHIEF_ARCHITECT.value: "Гл. архитектор / рук. проекта",
    Role.ARCHITECT.value: "Архитектор",
    Role.GEN_PLANNER.value: "Ген. планист",
    Role.STRUCTURAL.value: "Конструктор",
    Role.ADJACENT.value: "Смежные разделы",
    Role.GEODESY.value: "Геодезия (Хушбахт)",
    Role.SURVEY_MANAGER.value: "Менеджер обхода",
    Role.COLLECTION_MANAGER.value: "Менеджер сбора",
    Role.CASHIER.value: "Кассир",
}
LEAD_STATUS_LABELS = {
    LeadStatus.INQUIRY.value: "Обращение",
    LeadStatus.BRIEF.value: "Бриф",
    LeadStatus.CONTRACT.value: "Договор",
    LeadStatus.REJECTED.value: "Отказ",
}
PROJECT_STATUS_LABELS = {
    ProjectStatus.IN_WORK.value: "В работе",
    ProjectStatus.ON_APPROVAL.value: "На согласовании",
    ProjectStatus.DONE.value: "Сдан",
}
TASK_STATUS_LABELS = {
    TaskStatus.TODO.value: "К выполнению",
    TaskStatus.IN_PROGRESS.value: "В работе",
    TaskStatus.DONE.value: "Готово",
}
STAGE_STATUS_LABELS = {
    StageStatus.LOCKED.value: "Заблокирован",
    StageStatus.IN_WORK.value: "В работе",
    StageStatus.ON_APPROVAL.value: "На согласовании",
    StageStatus.DONE.value: "Завершён",
}
SERVICE_TYPE_LABELS = {
    AdditionalServiceType.GEODESY.value: "Геодезия / топосъёмка",
    AdditionalServiceType.REVISION.value: "Платная доработка",
    AdditionalServiceType.OTHER.value: "Прочее",
}


@router.get("/meta")
async def meta(user: CurrentUser):
    """Справочник значений и русских подписей для фронтенда."""
    return {
        "categories": [{"value": k, "label": v} for k, v in CATEGORY_LABELS.items()],
        "roles": [{"value": k, "label": v} for k, v in ROLE_LABELS.items()],
        "lead_statuses": [{"value": k, "label": v} for k, v in LEAD_STATUS_LABELS.items()],
        "project_statuses": [{"value": k, "label": v} for k, v in PROJECT_STATUS_LABELS.items()],
        "task_statuses": [{"value": k, "label": v} for k, v in TASK_STATUS_LABELS.items()],
        "stage_statuses": [{"value": k, "label": v} for k, v in STAGE_STATUS_LABELS.items()],
        "service_types": [{"value": k, "label": v} for k, v in SERVICE_TYPE_LABELS.items()],
        "construction_stages": [
            {"value": s.value, "label": CONSTRUCTION_STAGE_LABELS[s]} for s in ConstructionStage
        ],
        "stage_types": [
            {"value": s.value, "label": STAGE_LABELS[s], "order": i}
            for i, s in enumerate(STAGE_ORDER)
        ],
        "pricing_types": [
            {"value": TariffType.FIXED.value, "label": "Фиксированная"},
            {"value": TariffType.INDIVIDUAL.value, "label": "Индивидуальная"},
        ],
    }


# ---------- Города ----------
@router.get("/cities", response_model=list[CityOut])
async def list_cities(db: DbDep, user: CurrentUser):
    return (await db.execute(select(City).order_by(City.name))).scalars().all()


@router.post("/cities", response_model=CityOut, dependencies=[Depends(_manage)])
async def create_city(data: CityCreate, db: DbDep):
    existing = (await db.execute(select(City).where(City.name == data.name))).scalar_one_or_none()
    if existing:
        return existing
    c = City(name=data.name)
    db.add(c)
    await db.commit()
    await db.refresh(c)
    return c


# ---------- Объекты ----------
@router.get("/objects", response_model=list[ObjectOut])
async def list_objects(db: DbDep, user: CurrentUser):
    return (await db.execute(select(ProjectObject).order_by(ProjectObject.name))).scalars().all()


# ---------- Тарифы (БРФ-05) ----------
@router.get("/tariffs", response_model=list[TariffOut])
async def list_tariffs(db: DbDep, user: CurrentUser):
    return (await db.execute(select(Tariff).order_by(Tariff.category))).scalars().all()


@router.post("/tariffs", response_model=TariffOut, dependencies=[Depends(_manage)])
async def create_tariff(data: TariffIn, db: DbDep):
    t = Tariff(**data.model_dump())
    db.add(t)
    await db.commit()
    await db.refresh(t)
    return t


@router.patch("/tariffs/{tariff_id}", response_model=TariffOut, dependencies=[Depends(_manage)])
async def update_tariff(tariff_id: int, data: TariffIn, db: DbDep):
    t = await db.get(Tariff, tariff_id)
    if not t:
        raise HTTPException(status_code=404, detail="Тариф не найден")
    for k, v in data.model_dump().items():
        setattr(t, k, v)
    await db.commit()
    await db.refresh(t)
    return t


# ---------- Разделы (БРФ-03) ----------
@router.get("/sections", response_model=list[SectionOut])
async def list_sections(db: DbDep, user: CurrentUser):
    return (await db.execute(select(Section).order_by(Section.name))).scalars().all()


@router.post("/sections", response_model=SectionOut, dependencies=[Depends(_manage)])
async def create_section(data: SectionIn, db: DbDep):
    s = Section(**data.model_dump())
    db.add(s)
    await db.commit()
    await db.refresh(s)
    return s


@router.patch("/sections/{section_id}", response_model=SectionOut, dependencies=[Depends(_manage)])
async def update_section(section_id: int, data: SectionIn, db: DbDep):
    s = await db.get(Section, section_id)
    if not s:
        raise HTTPException(status_code=404, detail="Раздел не найден")
    for k, v in data.model_dump().items():
        setattr(s, k, v)
    await db.commit()
    await db.refresh(s)
    return s


# ---------- Настройки ----------
@router.get("/settings", response_model=list[SettingOut])
async def list_settings(db: DbDep, user: CurrentUser):
    await settings_service.ensure_defaults(db)
    await db.commit()
    return (await db.execute(select(SystemSetting).order_by(SystemSetting.key))).scalars().all()


@router.put("/settings/{key}", response_model=SettingOut, dependencies=[Depends(_manage)])
async def update_setting(key: str, data: SettingIn, db: DbDep):
    row = await settings_service.set_setting(db, key, data.value)
    await db.commit()
    await db.refresh(row)
    return row
