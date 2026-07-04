from pydantic import BaseModel, ConfigDict


class LoginIn(BaseModel):
    username: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    username: str
    email: str | None = None
    phone: str | None = None
    role: str
    position: str | None = None
    is_active: bool


class UserCreate(BaseModel):
    full_name: str
    username: str
    password: str
    role: str
    email: str | None = None
    phone: str | None = None
    position: str | None = None


class UserUpdate(BaseModel):
    full_name: str | None = None
    password: str | None = None
    role: str | None = None
    email: str | None = None
    phone: str | None = None
    position: str | None = None
    is_active: bool | None = None


TokenOut.model_rebuild()
