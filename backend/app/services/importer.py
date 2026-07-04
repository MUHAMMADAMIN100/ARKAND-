"""
Импорт существующих объектов надзора (~47) из файла (xlsx или csv).
Толерантен к названиям колонок (RU/EN). Возвращает список словарей с данными объектов.
"""
import csv
import io

# Сопоставление возможных заголовков → канонические поля
_COLUMN_MAP = {
    "developer_name": ["застройщик", "developer", "developer_name", "клиент", "имя", "название"],
    "developer_phone": ["телефон", "phone", "тел", "developer_phone"],
    "address": ["адрес", "address", "объект"],
    "city": ["город", "city"],
    "supervision_amount": ["сумма", "сумма надзора", "amount", "supervision_amount", "оплата"],
    "visit_frequency": ["частота", "обходы", "visit_frequency", "частота обходов"],
    "current_stage": ["стадия", "этап", "stage", "current_stage"],
}

_STAGE_ALIASES = {
    "фундамент": "foundation", "foundation": "foundation",
    "каркас": "frame", "frame": "frame",
    "кровля": "roof", "roof": "roof",
    "фасад": "facade", "facade": "facade",
    "отделка": "finishing", "finishing": "finishing",
    "завершено": "done", "done": "done", "готово": "done",
}


def _norm(h: str) -> str:
    return (h or "").strip().lower()


def _build_header_index(headers: list[str]) -> dict[str, int]:
    idx: dict[str, int] = {}
    normalized = [_norm(h) for h in headers]
    for field, aliases in _COLUMN_MAP.items():
        for i, h in enumerate(normalized):
            if h in aliases or any(h == a for a in aliases):
                idx[field] = i
                break
    return idx


def _row_to_obj(row: list, idx: dict[str, int]) -> dict | None:
    def cell(field: str):
        i = idx.get(field)
        if i is None or i >= len(row):
            return None
        v = row[i]
        return str(v).strip() if v is not None else None

    name = cell("developer_name")
    if not name:
        return None

    def to_float(v, default=0.0):
        try:
            return float(str(v).replace(" ", "").replace(",", "."))
        except (ValueError, TypeError):
            return default

    def to_int(v, default=1):
        try:
            return int(float(str(v).replace(",", ".")))
        except (ValueError, TypeError):
            return default

    stage_raw = _norm(cell("current_stage") or "")
    stage = _STAGE_ALIASES.get(stage_raw, "foundation")

    return {
        "developer_name": name,
        "developer_phone": cell("developer_phone"),
        "address": cell("address"),
        "city": cell("city"),
        "supervision_amount": to_float(cell("supervision_amount"), 0.0),
        "visit_frequency": max(1, min(3, to_int(cell("visit_frequency"), 1))),
        "current_stage": stage,
    }


def parse_csv(data: bytes) -> list[dict]:
    text = data.decode("utf-8-sig", errors="replace")
    reader = csv.reader(io.StringIO(text), delimiter=_sniff_delimiter(text))
    rows = list(reader)
    if not rows:
        return []
    idx = _build_header_index(rows[0])
    if "developer_name" not in idx:
        # без распознанного заголовка — считаем, что колонки идут по порядку
        idx = {"developer_name": 0, "address": 1, "supervision_amount": 2, "current_stage": 3}
        start = 0
    else:
        start = 1
    out = []
    for r in rows[start:]:
        obj = _row_to_obj(r, idx)
        if obj:
            out.append(obj)
    return out


def _sniff_delimiter(text: str) -> str:
    first = text.splitlines()[0] if text.splitlines() else ""
    if first.count(";") > first.count(","):
        return ";"
    return ","


def parse_xlsx(data: bytes) -> list[dict]:
    from openpyxl import load_workbook

    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ws = wb.active
    rows = [[c for c in row] for row in ws.iter_rows(values_only=True)]
    if not rows:
        return []
    idx = _build_header_index([str(c) if c is not None else "" for c in rows[0]])
    if "developer_name" not in idx:
        idx = {"developer_name": 0, "address": 1, "supervision_amount": 2, "current_stage": 3}
        start = 0
    else:
        start = 1
    out = []
    for r in rows[start:]:
        obj = _row_to_obj(list(r), idx)
        if obj:
            out.append(obj)
    return out


def parse_file(filename: str, data: bytes) -> list[dict]:
    name = (filename or "").lower()
    if name.endswith(".xlsx") or name.endswith(".xlsm"):
        return parse_xlsx(data)
    return parse_csv(data)
