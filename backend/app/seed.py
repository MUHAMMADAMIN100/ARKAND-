from datetime import date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .core.security import hash_password
from .models import (
    AdditionalService,
    Approval,
    Brief,
    City,
    Contract,
    KpiPlaceholder,
    Lead,
    PaymentPlanItem,
    Payment,
    Section,
    SupervisionObject,
    Tariff,
    User,
)
from .models.enums import (
    AdditionalServiceType,
    LeadStatus,
    PaymentItemStatus,
    PaymentKind,
    Role,
    SupervisionStatus,
)
from .services import billing, project_service, settings_service

USERS = [
    ("admin", "admin123", "Администратор", Role.ADMIN, "Администратор системы"),
    ("dovud", "dovud123", "Довуд", Role.OWNER, "Владелец (проектная)"),
    ("chief", "chief123", "Гл. архитектор", Role.CHIEF_ARCHITECT, "Руководитель проектов"),
    ("architect", "arch123", "Архитектор", Role.ARCHITECT, "Архитектор"),
    ("genplan", "gen123", "Ген. планист", Role.GEN_PLANNER, "Ген. планист"),
    ("struct", "str123", "Конструктор", Role.STRUCTURAL, "Конструктор"),
    ("adjacent", "adj123", "Смежные разделы", Role.ADJACENT, "Смежные разделы"),
    ("hushbaht", "geo123", "Хушбахт", Role.GEODESY, "Геодезия / топосъёмка"),
    ("survey1", "survey123", "Менеджер обхода", Role.SURVEY_MANAGER, "Авторский надзор"),
    ("collect1", "collect123", "Менеджер сбора", Role.COLLECTION_MANAGER, "Сбор оплат надзора"),
    ("cashier", "cash123", "Кассир", Role.CASHIER, "Касса проектной"),
]

CITIES = ["Душанбе", "Худжанд", "Бохтар", "Куляб", "Истаравшан"]

TARIFFS = [
    # category, name, pricing_type, base, per_m2, floor_coef, geodesy_per_m2
    ("private_house", "Частный дом", "fixed", 5000, 60, 0.08, 8),
    ("cottage", "Коттедж", "fixed", 8000, 80, 0.08, 10),
    ("multi_storey", "Многоэтажное здание", "individual", 30000, 45, 0.05, 6),
    ("commercial_simple", "Коммерческое (простое)", "fixed", 15000, 55, 0.06, 7),
    ("commercial_complex", "Коммерческое (сложное)", "individual", 40000, 90, 0.07, 12),
]

SECTIONS = [
    ("AR", "Архитектурные решения", 3000),
    ("KR", "Конструктивные решения", 4000),
    ("OV", "Отопление и вентиляция", 2500),
    ("VK", "Водоснабжение и канализация", 2500),
    ("EOM", "Электроснабжение", 2500),
    ("SS", "Слаботочные системы", 1500),
    ("GP", "Генеральный план", 2000),
    ("PB", "Пожарная безопасность", 1800),
]

KPIS = [
    ("role", "architect", "Проектов в работе", None, "шт", True),
    ("role", "survey_manager", "Обходов за месяц", None, "шт", True),
    ("role", "collection_manager", "Собрано за месяц", None, "сом", True),
    ("owner", "dovud", "Прибыль зоны за месяц", None, "сом", True),
]


async def seed_all(db: AsyncSession) -> None:
    # идемпотентность: если пользователи уже есть — только гарантируем настройки
    existing_users = (await db.execute(select(User))).scalars().first()
    await settings_service.ensure_defaults(db)

    if existing_users:
        await db.commit()
        return

    # --- Пользователи ---
    user_ids: dict[str, int] = {}
    for username, pwd, name, role, position in USERS:
        u = User(
            full_name=name, username=username, password_hash=hash_password(pwd),
            role=role.value, position=position, is_active=True,
        )
        db.add(u)
        await db.flush()
        user_ids[username] = u.id

    # владельцы для согласования расходов
    await settings_service.set_setting(db, "owner_ids", str(user_ids["dovud"]))

    # --- Города ---
    city_ids: dict[str, int] = {}
    for name in CITIES:
        c = City(name=name)
        db.add(c)
        await db.flush()
        city_ids[name] = c.id

    # --- Тарифы ---
    for cat, name, ptype, base, per_m2, fcoef, geo in TARIFFS:
        db.add(Tariff(
            category=cat, name=name, pricing_type=ptype,
            base_price=base, price_per_m2=per_m2, floor_coef=fcoef, geodesy_price_per_m2=geo,
        ))

    # --- Разделы ---
    for code, name, price in SECTIONS:
        db.add(Section(code=code, name=name, price=price))

    # --- KPI-заглушки ---
    for scope, subject, metric, value, unit, auto in KPIS:
        db.add(KpiPlaceholder(scope=scope, subject=subject, metric=metric, value=value, unit=unit, auto=auto))

    await db.flush()

    # --- Демонстрационные заявки ---
    lead_done = Lead(
        client_name="Каримов Азиз", phone="+992 900 11 22 33", email="karimov@mail.tj",
        city_id=city_ids["Душанбе"], address="ул. Айни, 24", category="cottage",
        area=280, floors=2, status=LeadStatus.CONTRACT.value, created_by_id=user_ids["chief"],
    )
    lead_brief = Lead(
        client_name="Рахимова Мадина", phone="+992 918 44 55 66",
        city_id=city_ids["Худжанд"], address="ул. Ленина, 5", category="private_house",
        area=160, floors=1, status=LeadStatus.BRIEF.value, created_by_id=user_ids["chief"],
    )
    lead_new = Lead(
        client_name="ООО «СтройИнвест»", phone="+992 935 77 88 99",
        city_id=city_ids["Душанбе"], address="пр. Рудаки, 120", category="commercial_simple",
        area=900, floors=4, status=LeadStatus.INQUIRY.value, created_by_id=user_ids["chief"],
    )
    lead_lost = Lead(
        client_name="Саидов Фаррух", phone="+992 901 00 00 00",
        city_id=city_ids["Бохтар"], category="private_house", area=120, floors=1,
        status=LeadStatus.REJECTED.value, reject_reason="Высокая стоимость, ушёл к конкуренту",
        created_by_id=user_ids["chief"],
    )
    db.add_all([lead_done, lead_brief, lead_new, lead_lost])
    await db.flush()

    # брифы
    from .services import pricing

    res_done = await pricing.calculate(db, "cottage", 280, 2, [], None)
    brief_done = Brief(
        lead_id=lead_done.id, category="cottage", area=280, floors=2, section_ids=[],
        tariff_id=res_done["tariff_id"], pricing_type=res_done["pricing_type"],
        computed_price=res_done["price"], price_breakdown=res_done["breakdown"],
    )
    res_brief = await pricing.calculate(db, "private_house", 160, 1, [], None)
    brief_b = Brief(
        lead_id=lead_brief.id, category="private_house", area=160, floors=1, section_ids=[],
        tariff_id=res_brief["tariff_id"], pricing_type=res_brief["pricing_type"],
        computed_price=res_brief["price"], price_breakdown=res_brief["breakdown"],
    )
    db.add_all([brief_done, brief_b])
    await db.flush()

    # --- Договор + проект по завершённой заявке ---
    total = brief_done.final_price
    scheme = [50, 30, 20]
    contract = Contract(
        number=await project_service.next_code(db, Contract, "ДГ", field="number"),
        lead_id=lead_done.id, client_name=lead_done.client_name, date=date.today(),
        total_amount=total, schedule_scheme=scheme,
    )
    db.add(contract)
    await db.flush()
    allocated = 0.0
    items = []
    for i, pct in enumerate(scheme):
        amount = round(total * pct / 100, 2)
        if i == len(scheme) - 1:
            amount = round(total - allocated, 2)
        allocated += amount
        it = PaymentPlanItem(
            contract_id=contract.id, order=i, percent=pct, amount=amount,
            due_date=date.today() + timedelta(days=30 * i),
            status=PaymentItemStatus.PAID.value if i == 0 else PaymentItemStatus.PENDING.value,
            paid_at=datetime.utcnow() if i == 0 else None,
            confirmed_by_id=user_ids["cashier"] if i == 0 else None,
        )
        items.append(it)
        db.add(it)
    await db.flush()

    project = await project_service.create_project_from_contract(db, contract, brief_done, lead_done)
    project.chief_id = user_ids["chief"]
    project.deadline = date.today() + timedelta(days=120)

    # поступление по первому платежу
    db.add(Payment(
        kind=PaymentKind.CONTRACT.value, method="transfer", project_id=project.id,
        plan_item_id=items[0].id, amount=float(items[0].amount), paid_on=date.today(),
        confirmed_by_id=user_ids["cashier"], created_by_id=user_ids["cashier"],
        comment=f"Предоплата по договору {contract.number}",
    ))

    # согласование эскиза (заказчик + руководство)
    db.add(Approval(
        project_id=project.id, subject="Финальный эскиз",
        client_approved=True, client_approved_at=datetime.utcnow(),
        management_approved=True, management_approved_at=datetime.utcnow(),
        management_by_id=user_ids["chief"],
    ))

    # доп. услуга — геодезия
    geo_price = await pricing.geodesy_price(db, "cottage", 280)
    db.add(AdditionalService(
        project_id=project.id, type=AdditionalServiceType.GEODESY.value,
        title="Геодезия и топосъёмка", price=geo_price, area=280,
        performer_id=user_ids["hushbaht"], created_by_id=user_ids["chief"],
    ))

    # --- Объекты надзора (демо, как импортированные) ---
    demo_sup = [
        ("Ниёзов Умед", "мкр. 46, дом 12", "Душанбе", 1500, "frame", 2),
        ("Джамолов Сино", "ул. Фирдавси, 8", "Худжанд", 1200, "foundation", 1),
        ("ООО «БаракатСтрой»", "ул. Сомони, 40", "Бохтар", 2500, "roof", 3),
    ]
    for name, addr, city, amount, stage, freq in demo_sup:
        sup = SupervisionObject(
            code=await project_service.next_code(db, SupervisionObject, "SUP"),
            developer_name=name, address=addr, city_id=city_ids.get(city),
            supervision_amount=amount, current_stage=stage, visit_frequency=freq,
            status=SupervisionStatus.ACTIVE.value, imported=True,
            manager_id=user_ids["survey1"], started_on=date.today() - timedelta(days=75),
        )
        db.add(sup)
        await db.flush()
        await billing.ensure_supervision_invoices(db, sup)

    await db.commit()
