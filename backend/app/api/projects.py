from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Approval, Project, ProjectStage
from ..models.enums import (
    STAGE_ORDER,
    ProjectStatus,
    Role,
    StageStatus,
    StageType,
)
from ..schemas.project import (
    ProjectCreate,
    ProjectListOut,
    ProjectOut,
    ProjectUpdate,
    StageOut,
    StageUpdate,
)
from ..services import project_service

router = APIRouter()


async def _load(db, project_id: int) -> Project:
    p = await db.get(Project, project_id)
    if not p:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return p


async def _recompute_status(db, project: Project) -> None:
    stages = (
        await db.execute(select(ProjectStage).where(ProjectStage.project_id == project.id))
    ).scalars().all()
    if stages and all(s.status == StageStatus.DONE.value for s in stages):
        project.status = ProjectStatus.DONE.value
    elif any(s.status == StageStatus.ON_APPROVAL.value for s in stages):
        project.status = ProjectStatus.ON_APPROVAL.value
    else:
        project.status = ProjectStatus.IN_WORK.value


@router.get("", response_model=list[ProjectListOut])
async def list_projects(
    db: DbDep,
    user: CurrentUser,
    status: str | None = Query(None),
    search: str | None = Query(None),
):
    stmt = select(Project).order_by(Project.created_at.desc())
    if status:
        stmt = stmt.where(Project.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    if search:
        s = search.lower()
        rows = [r for r in rows if s in r.client_name.lower() or s in r.code.lower()]
    return [ProjectListOut.model_validate(r) for r in rows]


@router.post("", response_model=ProjectOut, status_code=201)
async def create_project(data: ProjectCreate, db: DbDep, user: CurrentUser):
    code = await project_service.next_code(db, Project, "PRJ")
    project = Project(code=code, status=ProjectStatus.IN_WORK.value, **data.model_dump())
    db.add(project)
    await db.flush()
    for stage in project_service.build_stages(project.id, project.deadline):
        db.add(stage)
    await db.commit()
    await db.refresh(project)
    return ProjectOut.model_validate(project)


@router.get("/{project_id}", response_model=ProjectOut)
async def get_project(project_id: int, db: DbDep, user: CurrentUser):
    return ProjectOut.model_validate(await _load(db, project_id))


@router.patch("/{project_id}", response_model=ProjectOut)
async def update_project(project_id: int, data: ProjectUpdate, db: DbDep, user: CurrentUser):
    project = await _load(db, project_id)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(project, k, v)
    await db.commit()
    await db.refresh(project)
    return ProjectOut.model_validate(project)


# ---------- Этапы ----------
@router.patch("/{project_id}/stages/{stage_id}", response_model=StageOut)
async def update_stage(project_id: int, stage_id: int, data: StageUpdate, db: DbDep, user: CurrentUser):
    stage = await db.get(ProjectStage, stage_id)
    if not stage or stage.project_id != project_id:
        raise HTTPException(status_code=404, detail="Этап не найден")
    payload = data.model_dump(exclude_unset=True)
    if "status" in payload:
        stage.status = payload["status"]
        if payload["status"] == StageStatus.IN_WORK.value and not stage.started_at:
            stage.started_at = datetime.utcnow()
    if "due_date" in payload:
        stage.due_date = payload["due_date"]
    project = await _load(db, project_id)
    await _recompute_status(db, project)
    await db.commit()
    await db.refresh(stage)
    return StageOut.model_validate(stage)


@router.post("/{project_id}/stages/{stage_id}/complete", response_model=ProjectOut)
async def complete_stage(project_id: int, stage_id: int, db: DbDep, user: CurrentUser):
    """
    ЗАД-03 / СОГ-02: завершение этапа с разблокировкой следующего.
    Эскизный этап нельзя закрыть без двустороннего согласования (заказчик + руководство).
    """
    project = await _load(db, project_id)
    stages = sorted(project.stages, key=lambda s: s.order)
    stage = next((s for s in stages if s.id == stage_id), None)
    if not stage:
        raise HTTPException(status_code=404, detail="Этап не найден")

    # Ворота согласования эскиза (СОГ-01/02)
    if stage.type == StageType.SKETCH.value:
        approval = (
            await db.execute(
                select(Approval).where(
                    Approval.project_id == project_id, Approval.stage_id == stage_id
                )
            )
        ).scalars().first()
        if approval is None:
            approval = (
                await db.execute(select(Approval).where(Approval.project_id == project_id))
            ).scalars().first()
        if not approval or not approval.fully_approved:
            raise HTTPException(
                status_code=400,
                detail="Эскиз не согласован обеими сторонами (заказчик + руководство)",
            )

    stage.status = StageStatus.DONE.value
    stage.done_at = datetime.utcnow()

    # разблокируем следующий по порядку
    nxt = next((s for s in stages if s.order == stage.order + 1), None)
    if nxt and nxt.status == StageStatus.LOCKED.value:
        nxt.status = StageStatus.IN_WORK.value
        nxt.started_at = datetime.utcnow()

    await _recompute_status(db, project)
    await db.commit()
    await db.refresh(project)
    return ProjectOut.model_validate(project)


@router.post("/{project_id}/to-supervision", response_model=ProjectOut)
async def to_supervision(project_id: int, db: DbDep, user: CurrentUser, amount: float = Query(0)):
    """НАД-01: перевод проданного эскиза в объект авторского надзора."""
    project = await _load(db, project_id)
    await project_service.create_supervision_from_project(db, project, amount)
    await db.commit()
    await db.refresh(project)
    return ProjectOut.model_validate(project)
