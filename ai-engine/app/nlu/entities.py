"""Extraction d'entités : règles + regex + correspondance approximative (rapidfuzz). Aucun modèle lourd."""
from __future__ import annotations

import re
from datetime import date
from typing import Any

from ..services.catalog import CityIndex
from .embeddings import normalize

MONTHS = {
    "january": 1, "janvier": 1, "february": 2, "fevrier": 2, "march": 3, "mars": 3, "april": 4, "avril": 4, "may": 5, "mai": 5,
    "june": 6, "juin": 6, "july": 7, "juillet": 7, "august": 8, "aout": 8, "september": 9, "septembre": 9, "october": 10,
    "octobre": 10, "november": 11, "novembre": 11, "december": 12, "decembre": 12,
}
SEASONS = {"winter": [12, 1, 2], "hiver": [12, 1, 2], "spring": [3, 4, 5], "printemps": [3, 4, 5], "summer": [6, 7, 8], "ete": [6, 7, 8],
           "autumn": [9, 10, 11], "fall": [9, 10, 11], "automne": [9, 10, 11]}
NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
                "un": 1, "une": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5, "sept": 7, "huit": 8, "neuf": 9, "dix": 10}
CURRENCIES = {"dh": "MAD", "dhs": "MAD", "mad": "MAD", "dirham": "MAD", "dirhams": "MAD", "euro": "EUR", "euros": "EUR", "eur": "EUR",
              "€": "EUR", "usd": "USD", "$": "USD", "dollar": "USD", "dollars": "USD", "£": "GBP", "gbp": "GBP", "pounds": "GBP"}
INTERESTS = {
    "culture": ["culture", "cultural", "culturel", "culturelle", "museum", "museums", "musee", "musees", "art", "traditional", "traditionnel"],
    "history": ["history", "historic", "historical", "histoire", "historique", "monuments", "heritage", "patrimoine", "ruins"],
    "food": ["food", "gastronomy", "gastronomie", "cuisine", "restaurants", "restaurant", "foodie", "street food", "culinary", "manger"],
    "nature": ["nature", "hiking", "randonnee", "mountain", "montagne", "park", "parks", "outdoor", "plein air", "desert", "wildlife"],
    "beach": ["beach", "beaches", "plage", "plages", "sea", "mer", "seaside", "coast", "surf"],
    "shopping": ["shopping", "souk", "souks", "markets", "marches", "boutiques"],
    "relax": ["relax", "relaxing", "relaxation", "detente", "repos", "spa", "chill", "hammam", "calm"],
    "adventure": ["adventure", "aventure", "adrenaline", "extreme", "quad", "diving", "plongee"],
    "nightlife": ["nightlife", "night life", "vie nocturne", "clubs", "bars", "party", "sortie", "soiree"],
    "family": ["family", "famille", "kids", "children", "enfants", "familial"],
    "sport": ["sport", "sports", "golf", "kitesurf", "football", "cycling", "velo"],
    "photography": ["photography", "photo", "photos", "photographie", "instagram", "photogenic"],
    "architecture": ["architecture", "architectural", "buildings", "palaces", "palais", "mosques"],
}
STYLE_WORDS = {
    "budget": ["small budget", "tight budget", "cheap", "low budget", "low-cost", "petit budget", "budget serre", "pas cher", "economique",
               "backpack", "backpacker", "petits prix", "bon marche", "affordable", "abordable", "budget limite"],
    "luxury": ["luxury", "luxe", "high-end", "5 star", "five star", "premium", "haut de gamme", "luxueux"],
    "comfort": ["comfortable", "comfort", "confort", "medium budget", "moderate", "budget moyen", "mid-range"],
}
PACE_WORDS = {"relaxed": ["relaxed", "relaxing", "relax", "tranquille", "slow", "slowly", "chill", "less tiring", "moins fatigant", "lighter", "plus calme", "leger", "allege", "lighten"],
              "intense": ["intense", "packed", "busy", "chargé", "charge", "full program", "maximum", "tout voir", "see everything"]}
COUNTRIES_FR = {"maroc": "Morocco", "espagne": "Spain", "italie": "Italy", "allemagne": "Germany", "grece": "Greece", "turquie": "Turkey",
                "egypte": "Egypt", "tunisie": "Tunisia", "emirats": "United Arab Emirates", "thailande": "Thailand", "japon": "Japan",
                "etats-unis": "United States", "etats unis": "United States", "bresil": "Brazil", "afrique du sud": "South Africa",
                "mexique": "Mexico", "singapour": "Singapore", "pays-bas": "Netherlands", "royaume-uni": "United Kingdom",
                "autriche": "Austria", "republique tcheque": "Czechia", "france": "France", "portugal": "Portugal",
                "morocco": "Morocco", "spain": "Spain", "italy": "Italy", "germany": "Germany", "greece": "Greece", "turkey": "Turkey",
                "egypt": "Egypt", "tunisia": "Tunisia", "uae": "United Arab Emirates", "thailand": "Thailand", "japan": "Japan",
                "usa": "United States", "brazil": "Brazil", "mexico": "Mexico", "netherlands": "Netherlands", "uk": "United Kingdom",
                "austria": "Austria", "czechia": "Czechia"}

_NUM = r"(\d+(?:[ .,]\d{3})*(?:[.,]\d+)?|\d+)"
_MONEY_AFTER = re.compile(rf"{_NUM}\s*(dhs?|mad|dirhams?|euros?|eur|€|usd|\$|dollars?|£|gbp|pounds)(?![a-z])", re.I)
_MONEY_BEFORE = re.compile(rf"(\$|€|£)\s*{_NUM}")


def _to_number(s: str) -> float:
    s = s.replace(" ", "")
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):
        s = re.sub(r"[.,]", "", s)
    return float(s.replace(",", "."))


def extract_money(text: str) -> tuple[float | None, str | None]:
    m = _MONEY_AFTER.search(text)
    if m:
        return _to_number(m.group(1)), CURRENCIES.get(m.group(2).lower())
    m = _MONEY_BEFORE.search(text)
    if m:
        return _to_number(m.group(2)), CURRENCIES.get(m.group(1))
    return None, None


def extract_duration(t: str) -> int | None:
    n = normalize(t)
    m = re.search(r"\b(\d{1,2})\s*(?:-|\s)?\s*(?:days?|jours?|nights?|nuits?|j)\b", n)
    if m:
        return int(m.group(1))
    m = re.search(r"\b(one|two|three|four|five|six|seven|eight|nine|ten|un|une|deux|trois|quatre|cinq|sept|huit|neuf|dix)\s+(?:days?|jours?|journees?|nights?|nuits?)\b", n)
    if m:
        return NUMBER_WORDS[m.group(1)]
    m = re.search(r"\b(\d{1,2}|one|two|three|un|une|deux|trois)?\s*(?:weeks?|semaines?)\b", n)
    if m:
        k = m.group(1)
        k = int(k) if k and k.isdigit() else NUMBER_WORDS.get(k or "", 1)
        return 7 * k
    if re.search(r"\bweek-?\s?ends?\b", n):
        return 2
    return None


def extract_dates(t: str) -> dict[str, Any]:
    out: dict[str, Any] = {}
    n = normalize(t)
    m = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", n)
    if m:
        out["start_date"] = m.group(0)
        out["month"] = int(m.group(2))
        return out
    m = re.search(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b", n)
    if m:
        out["start_date"] = f"{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}"
        out["month"] = int(m.group(2))
        return out
    words = re.findall(r"[a-z]+", n)
    for w in words:
        if w in MONTHS and not (w == "mars" and False):
            out["month"] = MONTHS[w]
            break
    for w in words:
        if w in SEASONS:
            out["season"] = w
            out["season_months"] = SEASONS[w]
            break
    return out


def extract_interests(t: str) -> list[str]:
    n = f" {normalize(t)} "
    found = []
    for key, words in INTERESTS.items():
        if any(f" {normalize(w)} " in n or f" {normalize(w)}s " in n for w in words):
            found.append(key)
    return found


def extract_travelers(t: str) -> int | None:
    n = normalize(t)
    m = re.search(r"\b(\d{1,2})\s*(?:people|persons|travell?ers|adults|personnes|voyageurs|adultes|pax)\b", n)
    if m:
        return int(m.group(1))
    m = re.search(r"\b(?:for|pour)\s+(two|three|four|five|deux|trois|quatre|cinq|2|3|4|5)\b(?!\s*(?:days?|jours?|nights?|nuits?))", n)
    if m:
        v = m.group(1)
        return int(v) if v.isdigit() else NUMBER_WORDS[v]
    if re.search(r"\b(couple|honeymoon|lune de miel|my wife|my husband|ma femme|mon mari|my girlfriend|my boyfriend)\b", n):
        return 2
    if re.search(r"\b(solo|alone|seul|seule|by myself)\b", n):
        return 1
    return None


def extract_level(t: str) -> tuple[str | None, str | None]:
    n = normalize(t)
    for style, words in STYLE_WORDS.items():
        if any(normalize(w) in n for w in words):
            return style, {"budget": "low", "comfort": "medium", "luxury": "high"}[style]
    return None, None


def extract_pace(t: str) -> str | None:
    n = normalize(t)
    for pace, words in PACE_WORDS.items():
        if any(normalize(w) in n for w in words):
            return pace
    return None


def extract_countries(t: str) -> list[str]:
    n = f" {normalize(t)} "
    return sorted({v for k, v in COUNTRIES_FR.items() if f" {k} " in n})


_UNKNOWN_PLACE = re.compile(r"\b(?:in|to|for|at|visit|around|about|de|à|a|au|pour|vers|sur|from|between|entre|and|et|or|ou|vs|versus)\s+"
                            r"([A-ZÀ-Ý][\w'’À-ÿ-]{2,}(?:\s+[A-ZÀ-Ý][\w'’À-ÿ-]{2,})?)")
_NOT_PLACES = {"hello", "hi", "what", "how", "where", "when", "which", "who", "please", "monday", "tuesday", "wednesday", "thursday",
               "friday", "saturday", "sunday", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche", "can", "could",
               "tell", "give", "make", "plan", "bonjour", "salut", "quel", "quelle", "comment", "combien", "pour", "peux", "dis"}


def unknown_place(text: str, index: CityIndex) -> str | None:
    """Mot capitalisé après une préposition qui n'est ni une ville connue, ni un mois, ni un pays : ville hors base probable."""
    for m in _UNKNOWN_PLACE.finditer(text):
        cand = m.group(1).strip()
        low = normalize(cand)
        if low in _NOT_PLACES or low in MONTHS or low in COUNTRIES_FR or low in SEASONS:
            continue
        if index.exact_in_text(cand) or index.fuzzy_in_text(cand, 80):
            continue
        if any(normalize(i) == low for words in INTERESTS.values() for i in words):
            continue
        return cand
    return None


def extract(text: str, index: CityIndex) -> dict[str, Any]:
    ent: dict[str, Any] = {}
    hits = index.exact_in_text(text)
    ids = [cid for cid, _ in hits]
    for cid in index.fuzzy_in_text(text):
        if cid not in ids:
            ids.append(cid)
    if ids:
        ent["city"] = index.get(ids[0]).name
        ent["city_id"] = ids[0]
        if len(ids) > 1:
            ent["cities"] = [index.get(i).name for i in ids]
            ent["city2"] = index.get(ids[1]).name
            ent["city2_id"] = ids[1]
    else:
        u = unknown_place(text, index)
        if u:
            ent["unknown_city"] = u
    countries = extract_countries(text)
    if countries:
        ent["country"] = countries[0]
    d = extract_duration(text)
    if d:
        ent["days"] = d
    ent.update(extract_dates(text))
    amount, cur = extract_money(text)
    if amount is not None:
        ent["budget_amount"], ent["currency"] = amount, cur
    style, level = extract_level(text)
    if style:
        ent["style"], ent["budget"] = style, level
    tr = extract_travelers(text)
    if tr:
        ent["travelers"] = tr
    interests = extract_interests(text)
    if interests:
        ent["interests"] = interests
    pace = extract_pace(text)
    if pace:
        ent["pace"] = pace
    m = re.search(r"\b(?:day|jour|journee)\s*(\d{1,2})\b", normalize(text))
    if m:
        ent["day_ref"] = int(m.group(1))
    return ent


_MASK_RULES = [
    (re.compile(rf"{_NUM}\s*(?:dhs?|mad|dirhams?|euros?|eur|€|usd|\$|dollars?|£|gbp|pounds)(?![a-z])|(?:\$|€|£)\s*{_NUM}", re.I), " BUDGET "),
    (re.compile(r"\b(" + "|".join(MONTHS) + r")\b"), " MONTH "),
    (re.compile(r"\b\d+\b"), " NUM "),
]


def mask(text: str, index: CityIndex) -> str:
    """Remplace villes, montants, mois et nombres par des jetons : le classifieur apprend la FORME de la phrase,
    pas le nom des villes."""
    t = text
    for rx, tok in _MASK_RULES[:1]:
        t = rx.sub(tok, t)
    t = normalize(t)
    for key in sorted(index.keys, key=len, reverse=True):
        t = re.sub(rf"(?<![a-z0-9]){re.escape(key)}(?![a-z0-9])", " city ", t)
    words = t.replace("'", " ' ").split(" ")
    fz = [i for i, w in enumerate(words) if len(w) >= 5 and w.isalpha() and w != "city"]
    for i in fz:
        if index.fuzzy_in_text(words[i], 87):
            words[i] = "city"
    t = " ".join(words)
    for rx, tok in _MASK_RULES[1:]:
        t = rx.sub(tok.lower(), normalize(t))
    return re.sub(r"\s+", " ", t).strip()
