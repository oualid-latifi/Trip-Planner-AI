"""Lecture prudente des horaires OpenStreetMap (opening_hours). Format non géré => None (inconnu), jamais deviné."""
from __future__ import annotations

import re

_DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"]
_RANGE = re.compile(r"^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$")


def _days(spec: str) -> set[int] | None:
    out: set[int] = set()
    for part in spec.lower().split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-", 1)
            if a not in _DAYS or b not in _DAYS:
                return None
            i, j = _DAYS.index(a), _DAYS.index(b)
            out |= set(range(i, j + 1)) if i <= j else set(range(i, 7)) | set(range(0, j + 1))
        elif part in _DAYS:
            out.add(_DAYS.index(part))
        else:
            return None
    return out


def parse(oh: str | None) -> dict[int, list[tuple[int, int]]] | None:
    """-> {jour(0=lundi): [(début_min, fin_min), ...]} ou None si absent / format non supporté."""
    if not oh:
        return None
    oh = oh.strip()
    if oh == "24/7":
        return {d: [(0, 1440)] for d in range(7)}
    week: dict[int, list[tuple[int, int]]] = {}
    for rule in [r.strip() for r in oh.split(";") if r.strip()]:
        m = re.match(r"^((?:[A-Za-z]{2}(?:-[A-Za-z]{2})?)(?:,\s*[A-Za-z]{2}(?:-[A-Za-z]{2})?)*)?\s*(.*)$", rule)
        if not m:
            return None
        day_spec, times = m.group(1), m.group(2).strip()
        days = _days(day_spec) if day_spec else set(range(7))
        if days is None:
            return None
        if times.lower() in ("off", "closed"):
            ranges: list[tuple[int, int]] = []
        else:
            ranges = []
            for tr in [t.strip() for t in times.split(",") if t.strip()]:
                mm = _RANGE.match(tr)
                if not mm:
                    return None
                a, b = int(mm.group(1)) * 60 + int(mm.group(2)), int(mm.group(3)) * 60 + int(mm.group(4))
                ranges.append((a, b if b > a else b + 1440))
            if not ranges:
                return None
        for d in days:
            week[d] = ranges
    return week


def is_open(oh: str | None, weekday: int | None, start_min: int, duration: int = 30) -> bool | None:
    """True/False si on sait ; None si horaires inconnus. weekday=None : date inconnue -> ouvert la majorité de la semaine."""
    week = parse(oh)
    if week is None:
        return None

    def open_on(d: int) -> bool:
        return any(a <= start_min and start_min + min(duration, 30) <= b for a, b in week.get(d, []))
    if weekday is not None:
        return open_on(weekday)
    return sum(open_on(d) for d in range(7)) >= 4
