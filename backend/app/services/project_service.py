from datetime import date

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import (
    Brief,
    Contract,
    Lead,
    Project,
    ProjectObject,
    ProjectStage,
    SupervisionObject,
)
from ..models.enums import (
    STAGE_ORDER,
    ProjectStatus,
    StageStatus,
    StageType,
    SupervisionStatus,
)


async def next_code(db: AsyncSession, model, prefix: str, field: str = "code") -> str:
    column = getattr(model, field)
    n = (await db.execute(select(func.count()).select_from(model))).scalar() or 0
    n += 1
    while True:
        code = f"{prefix}-{n:04d}"
        exists = (await db.execute(select(model).where(column == code))).scalar_one_or_none()
        if not exists:
            return code
        n += 1


def build_stages(project_id: int, deadline: date | None) -> list[ProjectStage]:
    """ПРО-04: этапы в правильном порядке; первый этап открыт, остальные заблокированы."""
    stages: list[ProjectStage] = []
    for i, st in enumerate(STAGE_ORDER):
        stages.append(
            ProjectStage(
                project_id=project_id,
                type=st.value,
                order=i,
                status=StageStatus.IN_WORK.value if i == 0 else StageStatus.LOCKED.value,
                due_date=deadline if i == len(STAGE_ORDER) - 1 else None,
            )
        )
    return stages


async def create_project_from_contract(
    db: AsyncSession, contract: Contract, brief: Brief | None, lead: Lead | None
) -> Project:
    """ДОГ-06: запуск проекта во внутренний процесс после договора/предоплаты."""
    code = await next_code(db, Project, "PRJ")

    # ПРО-06: объект создаётся и привязывается автоматически (скрыто от пользователя)
    obj = ProjectObject(
        city_id=lead.city_id if lead else None,
        name=f"Объект по договору {contract.number}",
        address=lead.address if lead else None,
    )
    db.add(obj)
    await db.flush()

    project = Project(
        code=code,
        lead_id=contract.lead_id,
        client_name=contract.client_name,
        client_phone=lead.phone if lead else None,
        object_id=obj.id,
        city_id=lead.city_id if lead else None,
        address=lead.address if lead else None,
        category=brief.category if brief else (lead.category if lead else "private_house"),
        amount=float(contract.total_amount),
        status=ProjectStatus.IN_WORK.value,
    )
    db.add(project)
    await db.flush()

    for stage in build_stages(project.id, project.deadline):
        db.add(stage)

    contract.project_id = project.id
    await db.flush()
    return project


async def create_supervision_from_project(
    db: AsyncSession, project: Project, amount: float = 0
) -> SupervisionObject:
    """НАД-01/05: перевод проданного эскиза в объект надзора с привязкой проекта."""
    existing = (
        await db.execute(
            select(SupervisionObject).where(SupervisionObject.project_id == project.id)
        )
    ).scalar_one_or_none()
    if existing:
        return existing

    code = await next_code(db, SupervisionObject, "SUP")
    sup = SupervisionObject(
        code=code,
        developer_name=project.client_name,
        developer_phone=project.client_phone,
        project_id=project.id,
        object_id=project.object_id,
        city_id=project.city_id,
        address=project.address,
        supervision_amount=amount,
        current_stage="foundation",
        status=SupervisionStatus.ACTIVE.value,
        started_on=date.today(),
    )
    db.add(sup)
    await db.flush()
    return sup
