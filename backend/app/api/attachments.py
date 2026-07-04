import os
import uuid

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from sqlalchemy import select

from ..core.config import settings
from ..core.deps import CurrentUser, DbDep
from ..models import Attachment
from ..schemas.misc import AttachmentOut

router = APIRouter()

# ПРО-05: хранение документов, чертежей и результатов в карточке проекта.
_ALLOWED_ENTITIES = {"project", "supervision", "lead"}


@router.get("", response_model=list[AttachmentOut])
async def list_attachments(
    db: DbDep,
    user: CurrentUser,
    entity_type: str = Query(...),
    entity_id: int = Query(...),
):
    rows = (
        await db.execute(
            select(Attachment)
            .where(Attachment.entity_type == entity_type, Attachment.entity_id == entity_id)
            .order_by(Attachment.created_at.desc())
        )
    ).scalars().all()
    return [AttachmentOut.model_validate(a) for a in rows]


@router.post("/{entity_type}/{entity_id}", response_model=list[AttachmentOut], status_code=201)
async def upload_attachments(
    entity_type: str,
    entity_id: int,
    db: DbDep,
    user: CurrentUser,
    files: list[UploadFile] = File(...),
):
    if entity_type not in _ALLOWED_ENTITIES:
        raise HTTPException(status_code=400, detail="Недопустимый тип сущности")

    folder = os.path.join(settings.UPLOAD_DIR, "attachments", entity_type)
    os.makedirs(folder, exist_ok=True)

    created: list[Attachment] = []
    for f in files:
        content = await f.read()
        ext = os.path.splitext(f.filename or "")[1].lower()
        name = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(folder, name)
        with open(path, "wb") as out:
            out.write(content)
        att = Attachment(
            entity_type=entity_type,
            entity_id=entity_id,
            filename=f.filename or name,
            url=f"/uploads/attachments/{entity_type}/{name}",
            content_type=f.content_type,
            size=len(content),
            uploaded_by_id=user.id,
        )
        db.add(att)
        created.append(att)

    await db.commit()
    for a in created:
        await db.refresh(a)
    return [AttachmentOut.model_validate(a) for a in created]


@router.delete("/{attachment_id}")
async def delete_attachment(attachment_id: int, db: DbDep, user: CurrentUser):
    att = await db.get(Attachment, attachment_id)
    if not att:
        raise HTTPException(status_code=404, detail="Файл не найден")
    # удаляем физический файл (если есть)
    try:
        rel = att.url.replace("/uploads/", "", 1)
        path = os.path.join(settings.UPLOAD_DIR, *rel.split("/"))
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass
    await db.delete(att)
    await db.commit()
    return {"ok": True}
