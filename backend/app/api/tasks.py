from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..models import Project, Task
from ..models.enums import Role, TaskStatus
from ..schemas.project import TaskCreate, TaskOut, TaskUpdate

router = APIRouter()

# Роли-исполнители, которые по ЗАД-03 стартуют только после архитектора
_DEPENDENT_ROLES = {Role.GEN_PLANNER.value, Role.STRUCTURAL.value, Role.ADJACENT.value}


async def _architect_blocking(db, project_id: int) -> bool:
    """True, если по проекту есть задача архитектора, которая ещё не завершена."""
    tasks = (
        await db.execute(
            select(Task).where(Task.project_id == project_id, Task.assignee_role == Role.ARCHITECT.value)
        )
    ).scalars().all()
    if not tasks:
        return False
    return any(t.status != TaskStatus.DONE.value for t in tasks)


@router.get("", response_model=list[TaskOut])
async def list_tasks(
    db: DbDep,
    user: CurrentUser,
    project_id: int | None = Query(None),
    assignee_id: int | None = Query(None),
    status: str | None = Query(None),
):
    stmt = select(Task).order_by(Task.created_at.desc())
    if project_id:
        stmt = stmt.where(Task.project_id == project_id)
    if assignee_id:
        stmt = stmt.where(Task.assignee_id == assignee_id)
    if status:
        stmt = stmt.where(Task.status == status)
    rows = (await db.execute(stmt)).scalars().all()
    return [TaskOut.model_validate(t) for t in rows]


@router.get("/my", response_model=list[TaskOut])
async def my_tasks(db: DbDep, user: CurrentUser):
    """ЗАД-05: задачи, адресованные точно текущему исполнителю."""
    rows = (
        await db.execute(
            select(Task).where(Task.assignee_id == user.id).order_by(Task.due_date.is_(None), Task.due_date)
        )
    ).scalars().all()
    return [TaskOut.model_validate(t) for t in rows]


@router.post("", response_model=TaskOut, status_code=201)
async def create_task(data: TaskCreate, db: DbDep, user: CurrentUser):
    project = await db.get(Project, data.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Проект не найден")
    task = Task(
        **data.model_dump(),
        status=TaskStatus.TODO.value,
        created_by_id=user.id,
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return TaskOut.model_validate(task)


@router.patch("/{task_id}", response_model=TaskOut)
async def update_task(task_id: int, data: TaskUpdate, db: DbDep, user: CurrentUser):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Задача не найдена")
    payload = data.model_dump(exclude_unset=True)

    # ЗАД-03: смежные разделы не стартуют, пока архитектор не закрыл свою часть
    new_status = payload.get("status")
    role = payload.get("assignee_role", task.assignee_role)
    if (
        new_status in {TaskStatus.IN_PROGRESS.value, TaskStatus.DONE.value}
        and role in _DEPENDENT_ROLES
        and await _architect_blocking(db, task.project_id)
    ):
        raise HTTPException(
            status_code=400,
            detail="Сначала архитектор должен завершить свою часть (ЗАД-03)",
        )

    for k, v in payload.items():
        setattr(task, k, v)
    await db.commit()
    await db.refresh(task)
    return TaskOut.model_validate(task)


@router.delete("/{task_id}")
async def delete_task(task_id: int, db: DbDep, user: CurrentUser):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Задача не найдена")
    await db.delete(task)
    await db.commit()
    return {"ok": True}
