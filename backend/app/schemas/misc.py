from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    entity_type: str
    entity_id: int
    filename: str
    url: str
    content_type: str | None = None
    size: int | None = None
    uploaded_by_id: int | None = None
    created_at: datetime | None = None


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    kind: str
    title: str
    body: str | None = None
    due_at: datetime | None = None
    target_user_id: int | None = None
    entity_type: str | None = None
    entity_id: int | None = None
    is_read: bool
    created_at: datetime | None = None
