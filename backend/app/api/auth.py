from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from ..core.deps import CurrentUser, DbDep
from ..core.security import create_access_token, verify_password
from ..models import User
from ..schemas.auth import LoginIn, TokenOut, UserOut

router = APIRouter()


@router.post("/login", response_model=TokenOut)
async def login(data: LoginIn, db: DbDep):
    user = (
        await db.execute(select(User).where(User.username == data.username))
    ).scalar_one_or_none()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Неверный логин или пароль")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Пользователь заблокирован")
    token = create_access_token(user.id, user.role)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser):
    return UserOut.model_validate(user)
