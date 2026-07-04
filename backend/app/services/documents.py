"""
ДОГ-01/02: автоформирование документов (заявление, договор, фирменный бланк).
Документы формируются как самодостаточный печатный HTML (надёжно для кириллицы,
открывается в браузере и печатается/сохраняется в PDF). Данные берутся из брифа/договора.
"""
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Brief, Contract, Lead
from . import settings_service

_CATEGORY_LABELS = {
    "private_house": "Частный дом",
    "cottage": "Коттедж",
    "multi_storey": "Многоэтажное здание",
    "commercial_simple": "Коммерческое (простое)",
    "commercial_complex": "Коммерческое (сложное)",
}


def _money(v: float) -> str:
    return f"{float(v or 0):,.2f}".replace(",", " ").replace(".", ",") + " сом."


def _base_css() -> str:
    return """
    <style>
      * { box-sizing: border-box; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color:#1b1a1e; margin:0; padding:32px; background:#f4f3f5; }
      .doc { max-width:820px; margin:0 auto; background:#fff; padding:48px 56px; box-shadow:0 4px 24px rgba(0,0,0,.08); }
      .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #b01822; padding-bottom:18px; margin-bottom:26px; }
      .brand { font-size:26px; font-weight:800; letter-spacing:3px; color:#b01822; }
      .brand small { display:block; font-size:11px; letter-spacing:1px; color:#6b6772; font-weight:600; margin-top:4px; }
      .req { text-align:right; font-size:12px; color:#4b4952; max-width:320px; }
      h1 { font-size:20px; text-align:center; margin:8px 0 24px; }
      .row { display:flex; justify-content:space-between; font-size:13px; color:#4b4952; margin-bottom:18px; }
      p { font-size:14px; line-height:1.65; }
      table { width:100%; border-collapse:collapse; margin:18px 0; font-size:13px; }
      th, td { border:1px solid #ddd; padding:9px 12px; text-align:left; }
      th { background:#faf0f1; color:#b01822; }
      .sign { display:flex; justify-content:space-between; margin-top:56px; font-size:13px; }
      .sign div { width:44%; }
      .line { border-top:1px solid #333; margin-top:40px; padding-top:6px; color:#6b6772; }
      .total { text-align:right; font-size:16px; font-weight:700; margin-top:8px; }
      @media print { body { background:#fff; padding:0; } .doc { box-shadow:none; } .noprint { display:none; } }
      .noprint { text-align:center; margin-bottom:20px; }
      .btn { background:#b01822; color:#fff; border:0; padding:10px 22px; border-radius:8px; font-size:14px; cursor:pointer; }
    </style>
    """


def _header(company: str, requisites: str) -> str:
    return f"""
    <div class="head">
      <div class="brand">ARKAND<small>Проектная компания</small></div>
      <div class="req"><strong>{company}</strong><br>{requisites}</div>
    </div>
    """


def _print_button() -> str:
    return '<div class="noprint"><button class="btn" onclick="window.print()">🖨 Печать / Сохранить в PDF</button></div>'


async def _company(db: AsyncSession) -> tuple[str, str, str]:
    return (
        await settings_service.get_setting(db, "company_name"),
        await settings_service.get_setting(db, "company_requisites"),
        await settings_service.get_setting(db, "director_name"),
    )


async def application_html(db: AsyncSession, lead: Lead, brief: Brief | None) -> str:
    company, requisites, director = await _company(db)
    cat = _CATEGORY_LABELS.get((brief.category if brief else lead.category) or "", "—")
    area = (brief.area if brief else lead.area) or "—"
    floors = (brief.floors if brief else lead.floors) or "—"
    return f"""<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Заявление</title>{_base_css()}</head>
    <body>{_print_button()}<div class="doc">{_header(company, requisites)}
      <h1>Заявление на разработку проектной документации</h1>
      <p>Директору {company}<br>{director}</p>
      <p>от гр. <strong>{lead.client_name}</strong>, тел. {lead.phone}</p>
      <p>Прошу выполнить работы по разработке проектной документации на объект:</p>
      <table>
        <tr><th>Категория объекта</th><td>{cat}</td></tr>
        <tr><th>Площадь</th><td>{area} м²</td></tr>
        <tr><th>Этажность</th><td>{floors}</td></tr>
        <tr><th>Адрес объекта</th><td>{lead.address or '—'}</td></tr>
      </table>
      <div class="sign"><div><div class="line">Дата: {date.today().strftime('%d.%m.%Y')}</div></div>
      <div><div class="line">Подпись заявителя</div></div></div>
    </div></body></html>"""


async def contract_html(db: AsyncSession, contract: Contract, brief: Brief | None) -> str:
    company, requisites, director = await _company(db)
    cat = _CATEGORY_LABELS.get((brief.category if brief else "") or "", "—")
    rows = ""
    for it in sorted(contract.items, key=lambda x: x.order):
        rows += (
            f"<tr><td>Платёж {it.order + 1}</td><td>{float(it.percent):g}%</td>"
            f"<td>{_money(it.amount)}</td>"
            f"<td>{it.due_date.strftime('%d.%m.%Y') if it.due_date else '—'}</td></tr>"
        )
    return f"""<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Договор {contract.number}</title>{_base_css()}</head>
    <body>{_print_button()}<div class="doc">{_header(company, requisites)}
      <h1>Договор № {contract.number}</h1>
      <div class="row"><span>{company}</span><span>{contract.date.strftime('%d.%m.%Y')}</span></div>
      <p><strong>Исполнитель:</strong> {company}, в лице {director}, и <strong>Заказчик:</strong>
      {contract.client_name} — заключили настоящий договор о нижеследующем:</p>
      <p>1. Исполнитель обязуется разработать проектную документацию{f' ({cat})' if cat != '—' else ''}
      согласно утверждённому брифу. 2. Стоимость работ составляет
      <strong>{_money(contract.total_amount)}</strong>.</p>
      <p>3. Оплата производится по графику:</p>
      <table><tr><th>№</th><th>Доля</th><th>Сумма</th><th>Срок оплаты</th></tr>{rows}</table>
      <div class="total">Итого: {_money(contract.total_amount)}</div>
      <p>4. Изменения в проект после согласования финального эскиза оформляются отдельными
      платными дополнительными работами.</p>
      <div class="sign">
        <div><div class="line">Исполнитель / {director}</div></div>
        <div><div class="line">Заказчик / {contract.client_name}</div></div>
      </div>
    </div></body></html>"""


async def letterhead_html(db: AsyncSession, title: str = "Фирменный бланк", body: str = "") -> str:
    company, requisites, director = await _company(db)
    return f"""<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>{title}</title>{_base_css()}</head>
    <body>{_print_button()}<div class="doc">{_header(company, requisites)}
      <h1>{title}</h1><p>{body or '&nbsp;'}</p>
      <div class="sign"><div><div class="line">{director}</div></div>
      <div><div class="line">М.П.</div></div></div>
    </div></body></html>"""
