from pydantic import BaseModel, ConfigDict


class LeadCreate(BaseModel):
    client_name: str
    phone: str
    email: str | None = None
    city_id: int | None = None
    address: str | None = None
    category: str | None = None
    area: float | None = None
    floors: int | None = None
    comment: str | None = None


class LeadUpdate(BaseModel):
    client_name: str | None = None
    phone: str | None = None
    email: str | None = None
    city_id: int | None = None
    address: str | None = None
    category: str | None = None
    area: float | None = None
    floors: int | None = None
    comment: str | None = None
    status: str | None = None
    reject_reason: str | None = None


class BriefIn(BaseModel):
    category: str
    area: float = 0
    floors: int = 1
    section_ids: list[int] = []
    tariff_id: int | None = None
    pricing_type: str = "fixed"
    manual_price: float | None = None
    notes: str | None = None


class BriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    lead_id: int
    category: str
    area: float
    floors: int
    section_ids: list[int]
    tariff_id: int | None = None
    pricing_type: str
    computed_price: float
    manual_price: float | None = None
    final_price: float
    price_breakdown: dict
    notes: str | None = None


class LeadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    client_name: str
    phone: str
    email: str | None = None
    city_id: int | None = None
    address: str | None = None
    category: str | None = None
    area: float | None = None
    floors: int | None = None
    comment: str | None = None
    status: str
    reject_reason: str | None = None
    created_by_id: int | None = None
    brief: BriefOut | None = None
    created_at: object | None = None


class PriceCalcIn(BaseModel):
    category: str
    area: float = 0
    floors: int = 1
    section_ids: list[int] = []
    tariff_id: int | None = None


class PriceCalcOut(BaseModel):
    price: float
    breakdown: dict
    pricing_type: str
    tariff_id: int | None = None
