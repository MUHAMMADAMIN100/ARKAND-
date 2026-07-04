from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Approval, Project, ProjectStage
from ..models.enums import MANAGEMENT_ROLES, StageStatus, StageType
from ..schemas.project import ApprovalAct, ApprovalCreate, ApprovalOut

router = APIRouter()


@router.get("", response_model=list[ApprovalOut])
async def list_approvals(db: DbDep, user: CurrentUser, project_id: int | None = Query(None)):
    stmt = select(Approval).order_by(Approval.created_at.desc())
    if project_id:
        stmt = stmt.where(Approval.project_id == project_id)
    rows = (await db.execute(stmt)).scalars().all()
    return [ApprovalOut.model_validate(a) for a in rows]


@router.post("/project/{project_id}", response_model=ApprovalOut, status_code=201)
async def create_approval(project_id: int, data: ApprovalCreate, db: DbDep, user: CurrentUser):
    """СОГ-01: создать согласование финального эскиза. Ставит этап эскиза «на согласование»."""
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Проект не найден")

    stage_id = data.stage_id
    if stage_id is None:
        sketch = (
            await db.execute(
                select(ProjectStage).where(
                    ProjectStage.project_id == project_id, ProjectStage.type == StageType.SKETCH.value
                )
            )
        ).scalar_one_or_none()
        stage_id = sketch.id if sketch else None
        if sketch and sketch.status == StageStatus.IN_WORK.value:
            sketch.status = StageStatus.ON_APPROVAL.value

    approval = Approval(project_id=project_id, stage_id=stage_id, subject=data.subject)
    db.add(approval)
    await db.commit()
    await db.refresh(approval)
    return ApprovalOut.model_validate(approval)


@router.post("/{approval_id}/act", response_model=ApprovalOut)
async def act_approval(approval_id: int, data: ApprovalAct, db: DbDep, user: CurrentUser):
    """
    СОГ-01/03: подтверждение согласования одной из сторон (заказчик / руководство).
    Со стороны заказчика подтверждает менеджер/руководство от его имени (СОГ-01).
    """
    approval = await db.get(Approval, approval_id)
    if not approval:
        raise HTTPException(status_code=404, detail="Согласование не найдено")

    if data.side == "management":
        if user.role not in {r.value for r in MANAGEMENT_ROLES}:
            raise HTTPException(status_code=403, detail="Подтверждать от руководства может только руководство")
        approval.management_approved = data.approved
        approval.management_approved_at = datetime.utcnow() if data.approved else None
        approval.management_by_id = user.id if data.approved else None
    elif data.side == "client":
        approval.client_approved = data.approved
        approval.client_approved_at = datetime.utcnow() if data.approved else None
    else:
        raise HTTPException(status_code=400, detail="side должен быть client или management")

    await db.commit()
    await db.refresh(approval)
    return ApprovalOut.model_validate(approval)
