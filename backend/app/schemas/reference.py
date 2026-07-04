from pydantic import BaseModel, ConfigDict


class CityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class CityCreate(BaseModel):
    name: str


class ObjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    city_id: int | None = None
    name: str
    address: str | None = None


class TariffOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category: str
    name: str
    pricing_type: str
    base_price: float
    price_per_m2: float
    floor_coef: float
    geodesy_price_per_m2: float
    is_active: bool


class TariffIn(BaseModel):
    category: str
    name: str
    pricing_type: str = "fixed"
    base_price: float = 0
    price_per_m2: float = 0
    floor_coef: float = 1
    geodesy_price_per_m2: float = 0
    is_active: bool = True


class SectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    price: float
    is_active: bool


class SectionIn(BaseModel):
    code: str
    name: str
    price: float = 0
    is_active: bool = True


class SettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    key: str
    value: str
    description: str | None = None


class SettingIn(BaseModel):
    value: str
