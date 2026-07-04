from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep, require_roles
from ..core.security import hash_password
from ..models import User
from ..models.enums import Role
from ..schemas.auth import UserCreate, UserOut, UserUpdate

router = APIRouter()

_admin = require_roles(Role.ADMIN, Role.OWNER)


@router.get("", response_model=list[UserOut])
async def list_users(db: DbDep, user: CurrentUser):
    rows = (await db.execute(select(User).order_by(User.full_name))).scalars().all()
    return [UserOut.model_validate(u) for u in rows]


@router.post("", response_model=UserOut, dependencies=[Depends(_admin)])
async def create_user(data: UserCreate, db: DbDep):
    exists = (await db.execute(select(User).where(User.username == data.username))).scalar_one_or_none()
    if exists:
        raise HTTPException(status_code=400, detail="Логин уже занят")
    u = User(
        full_name=data.full_name,
        username=data.username,
        password_hash=hash_password(data.password),
        role=data.role,
        email=data.email,
        phone=data.phone,
        position=data.position,
    )
    db.add(u)
    await db.commit()
    await db.refresh(u)
    return UserOut.model_validate(u)


@router.patch("/{user_id}", response_model=UserOut, dependencies=[Depends(_admin)])
async def update_user(user_id: int, data: UserUpdate, db: DbDep):
    u = await db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    payload = data.model_dump(exclude_unset=True)
    if "password" in payload and payload["password"]:
        u.password_hash = hash_password(payload.pop("password"))
    else:
        payload.pop("password", None)
    for k, v in payload.items():
        setattr(u, k, v)
    await db.commit()
    await db.refresh(u)
    return UserOut.model_validate(u)


@router.delete("/{user_id}", dependencies=[Depends(_admin)])
async def deactivate_user(user_id: int, db: DbDep):
    u = await db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    u.is_active = False
    await db.commit()
    return {"ok": True}
