"""Recommandation de villes : score pondéré (intérêts, budget, saison, durée) + raisons lisibles. Poids configurables."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass

from sqlalchemy.orm import Session

from ..config import settings
from ..db import City, Climate, Place
from .catalog import convert, to_eur
from .i18n import INTEREST_LABEL, MONTH_NAMES

DEFAULT_WEIGHTS = {"interests": 0.35, "budget": 0.30, "season": 0.20, "duration": 0.15}


def weights() -> dict[str, float]:
    """Poids par défaut, surchargeables via la variable d'environnement RECO_WEIGHTS (JSON)."""
    w = dict(DEFAULT_WEIGHTS)
    raw = os.environ.get("RECO_WEIGHTS")
    if raw:
        w.update({k: float(v) for k, v in json.loads(raw).items() if k in w})
    total = sum(w.values()) or 1
    return {k: v / total for k, v in w.items()}


# intérêt -> (tags de ville, catégories de lieux de l'app)
INTEREST_MAP = {
    "culture": ({"culture", "history", "museums", "art", "medina", "crafts", "archaeology"}, {"CULTURE"}),
    "history": ({"history", "archaeology", "medina", "architecture"}, {"CULTURE"}),
    "food": ({"food", "cafes"}, {"FOOD"}),
    "nature": ({"nature", "mountain", "gardens", "desert"}, {"NATURE"}),
    "beach": ({"beach", "coast"}, {"RELAX"}),
    "shopping": ({"shopping", "medina"}, {"SHOPPING"}),
    "relax": ({"relax", "beach", "gardens"}, {"RELAX"}),
    "adventure": ({"adventure", "desert", "mountain", "wind-sports", "sport"}, {"SPORT", "NATURE"}),
    "nightlife": ({"nightlife", "music"}, set()),
    "family": ({"family", "gardens", "beach"}, {"NATURE"}),
    "sport": ({"sport", "wind-sports", "cycling"}, {"SPORT"}),
    "photography": ({"photography", "architecture", "romantic"}, {"CULTURE", "NATURE"}),
    "architecture": ({"architecture", "history", "mosques", "canals"}, {"CULTURE"}),
}


@dataclass
class Scored:
    city: City
    score: float
    reasons: list[str]
    budget_eur: float | None


def _interest_score(city: City, cat_counts: dict[str, int], interests: list[str], lang: str, reasons: list[str]) -> float:
    if not interests:
        return 0.5
    total = max(1, sum(cat_counts.values()))
    parts = []
    for it in interests:
        tags, cats = INTEREST_MAP.get(it, (set(), set()))
        tag_hit = 1.0 if set(city.tags or []) & tags else 0.0
        cat_share = min(1.0, sum(cat_counts.get(c, 0) for c in cats) / total * 2.5) if cats else 0.0
        sc = 0.65 * tag_hit + 0.35 * cat_share
        parts.append(sc)
        if sc >= 0.6:
            label = INTEREST_LABEL[lang].get(it, it)
            reasons.append(f"fort pour {label}" if lang == "fr" else f"strong for {label}")
    return sum(parts) / len(parts)


def _season_score(city: City, climate: list[Climate], month: int | None, lang: str, reasons: list[str]) -> float:
    if not month:
        return 0.6
    if month in (city.best_months or []):
        reasons.append(f"{MONTH_NAMES[lang][month - 1]} fait partie des meilleurs mois" if lang == "fr"
                       else f"{MONTH_NAMES[lang][month - 1]} is one of the best months")
        return 1.0
    row = next((c for c in climate if c.month == month), None)
    if not row:
        return 0.4
    comfort = max(0.0, 1 - abs(row.temp_mean_c - 22) / 18) * max(0.2, 1 - row.rainy_days / 12)
    return round(0.7 * comfort, 3)


def _budget_score(city: City, per_day_eur: float | None, style: str | None, lang: str, reasons: list[str]) -> float:
    if per_day_eur is None:
        if style == "budget":
            return max(0.0, 1 - (city.budget_medium - 30) / 150)
        if style == "luxury":
            return min(1.0, city.budget_high / 400)
        return 0.6
    r = per_day_eur / city.budget_low
    if r >= 2.2:
        reasons.append("budget très confortable" if lang == "fr" else "very comfortable budget")
        return 1.0
    if r >= 1.4:
        reasons.append("budget adapté" if lang == "fr" else "fits your budget")
        return 0.85
    if r >= 1.0:
        reasons.append("faisable en style économique" if lang == "fr" else "doable on a low-cost style")
        return 0.55
    return round(max(0.0, 0.3 * r), 3)


def _duration_score(n_attractions: int, days: int | None) -> float:
    if not days:
        return 0.6
    return min(1.0, n_attractions / (3.0 * days))


def recommend(s: Session, *, budget_total: float | None, currency: str, days: int | None, travelers: int, interests: list[str],
              month: int | None, style: str | None, limit: int, lang: str, exclude: set[int] | None = None) -> list[Scored]:
    w = weights()
    per_day_eur = None
    if budget_total is not None and days:
        per_day_eur = to_eur(budget_total, currency, settings.eur_rates) / (days * max(1, travelers))
    out = []
    for city in s.query(City).all():
        if exclude and city.id in exclude:
            continue
        cat_counts: dict[str, int] = {}
        n_attr = 0
        for p in s.query(Place).filter_by(city_id=city.id).all():
            cat_counts[p.app_category] = cat_counts.get(p.app_category, 0) + 1
            if p.category not in ("restaurant", "cafe", "hotel"):
                n_attr += 1
        climate = s.query(Climate).filter_by(city_id=city.id).all()
        reasons: list[str] = []
        sc_i = _interest_score(city, cat_counts, interests, lang, reasons)
        sc_b = _budget_score(city, per_day_eur, style, lang, reasons)
        sc_s = _season_score(city, climate, month, lang, reasons)
        sc_d = _duration_score(n_attr, days)
        score = w["interests"] * sc_i + w["budget"] * sc_b + w["season"] * sc_s + w["duration"] * sc_d
        if sc_d >= 1.0 and days:
            reasons.append(f"assez de lieux pour {days} jours" if lang == "fr" else f"enough places for {days} days")
        out.append(Scored(city, round(score, 4), reasons[:4], city.budget_medium * (days or 1) * travelers if city.budget_medium else None))
    out.sort(key=lambda x: (-x.score, x.city.name))
    return out[:limit]


def to_payload(scored: list[Scored], currency: str) -> list[dict]:
    return [{"city": x.city.name, "country": x.city.country, "score": x.score,
             "estimatedBudget": convert(x.budget_eur, currency, settings.eur_rates), "reasons": x.reasons} for x in scored]
