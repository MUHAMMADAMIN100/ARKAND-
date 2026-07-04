import os
import uuid
from datetime import date, datetime

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from sqlalchemy import select

from ..core.config import settings
from ..core.deps import CurrentUser, DbDep
from ..models import SiteVisit, SupervisionObject
from ..schemas.supervision import VisitCreate, VisitOut, VisitUpdate

router = APIRouter()

_ALLOWED_IMAGE = {"image/jpeg", "image/png", "image/webp", "image/gif"}


@router.get("", response_model=list[VisitOut])
async def list_visits(db: DbDep, user: CurrentUser, supervision_id: int | None = Query(None)):
    stmt = select(SiteVisit).order_by(SiteVisit.date.desc())
    if supervision_id:
        stmt = stmt.where(SiteVisit.supervision_id == supervision_id)
    rows = (await db.execute(stmt)).scalars().all()
    return [VisitOut.model_validate(v) for v in rows]


@router.post("/supervision/{sup_id}", response_model=VisitOut, status_code=201)
async def create_visit(sup_id: int, data: VisitCreate, db: DbDep, user: CurrentUser):
    """ОБХ-01/02/03: фиксация обхода (дата, менеджер, фото, отчёт, стадия)."""
    obj = await db.get(SupervisionObject, sup_id)
    if not obj:
        raise HTTPException(status_code=404, detail="Объект надзора не найден")
    visit = SiteVisit(
        supervision_id=sup_id,
        date=data.date or date.today(),
        manager_id=user.id,
        manager_name=user.full_name,
        report=data.report,
        construction_stage=data.construction_stage,
        photos=data.photos or [],
        stage_confirmed=data.stage_confirmed,
        confirmed_at=datetime.utcnow() if data.stage_confirmed else None,
    )
    db.add(visit)
    # НАД-04: синхронизируем текущую стадию стройки объекта
    if data.construction_stage:
        obj.current_stage = data.construction_stage
    await db.commit()
    await db.refresh(visit)
    return VisitOut.model_validate(visit)


@router.patch("/{visit_id}", response_model=VisitOut)
async def update_visit(visit_id: int, data: VisitUpdate, db: DbDep, user: CurrentUser):
    visit = await db.get(SiteVisit, visit_id)
    if not visit:
        raise HTTPException(status_code=404, detail="Обход не найден")
    payload = data.model_dump(exclude_unset=True)
    for k, v in payload.items():
        setattr(visit, k, v)
    if payload.get("construction_stage"):
        obj = await db.get(SupervisionObject, visit.supervision_id)
        if obj:
            obj.current_stage = payload["construction_stage"]
    await db.commit()
    await db.refresh(visit)
    return VisitOut.model_validate(visit)


@router.post("/{visit_id}/confirm-stage", response_model=VisitOut)
async def confirm_stage(visit_id: int, db: DbDep, user: CurrentUser):
    """
    ОБХ-04/05: подтверждение этапа = «построено по проекту» = ворота для продолжения стройки.
    """
    visit = await db.get(SiteVisit, visit_id)
    if not visit:
        raise HTTPException(status_code=404, detail="Обход не найден")
    visit.stage_confirmed = True
    visit.confirmed_at = datetime.utcnow()
    await db.commit()
    await db.refresh(visit)
    return VisitOut.model_validate(visit)


@router.post("/{visit_id}/photos", response_model=VisitOut)
async def upload_photos(visit_id: int, db: DbDep, user: CurrentUser, files: list[UploadFile] = File(...)):
    """ОБХ-02: загрузка фото хода работ."""
    visit = await db.get(SiteVisit, visit_id)
    if not visit:
        raise HTTPException(status_code=404, detail="Обход не найден")

    folder = os.path.join(settings.UPLOAD_DIR, "visits")
    os.makedirs(folder, exist_ok=True)

    urls = list(visit.photos or [])
    for f in files:
        if f.content_type not in _ALLOWED_IMAGE:
            raise HTTPException(status_code=400, detail=f"Недопустимый тип файла: {f.content_type}")
        ext = os.path.splitext(f.filename or "")[1].lower() or ".jpg"
        name = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(folder, name)
        content = await f.read()
        with open(path, "wb") as out:
            out.write(content)
        urls.append(f"/uploads/visits/{name}")

    visit.photos = urls
    await db.commit()
    await db.refresh(visit)
    return VisitOut.model_validate(visit)


@router.delete("/{visit_id}")
async def delete_visit(visit_id: int, db: DbDep, user: CurrentUser):
    visit = await db.get(SiteVisit, visit_id)
    if not visit:
        raise HTTPException(status_code=404, detail="Обход не найден")
    await db.delete(visit)
    await db.commit()
    return {"ok": True}
