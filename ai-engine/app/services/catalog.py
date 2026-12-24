"""Accès SQL aux faits exacts (villes, lieux, climat). Aucune donnée n'est inventée : champ absent = None."""
from __future__ import annotations

from rapidfuzz import fuzz, process
from sqlalchemy.orm import Session

from ..db import City, Climate, Culture, Place, Transport
from ..nlu.embeddings import normalize


class CityIndex:
    """Index nom/alias -> ville, avec correspondance approximative (« marakech » -> Marrakech)."""

    def __init__(self, cities: list[City]):
        self.by_id = {c.id: c for c in cities}
        self.names: dict[str, int] = {}
        for c in cities:
            for n in [c.name, c.slug.replace("-", " ")] + list(c.aliases or []):
                key = normalize(n).strip()
                if len(key) >= 3:
                    self.names.setdefault(key, c.id)
        self.keys = list(self.names)

    def exact_in_text(self, text: str) -> list[tuple[int, str]]:
        """Villes citées dans un texte (mots entiers, plus long alias d'abord)."""
        t = f" {normalize(text)} "
        found, taken = [], []
        for key in sorted(self.keys, key=len, reverse=True):
            i = t.find(f" {key} ")
            if i < 0:
                i = t.find(f" {key}'")
            if i >= 0 and not any(a <= i < b for a, b in taken):
                taken.append((i, i + len(key)))
                found.append((i, self.names[key], key))
        found.sort()
        return [(cid, key) for _, cid, key in found]

    def fuzzy_in_text(self, text: str, threshold: int = 86) -> list[int]:
        """Rattrapage orthographique mot par mot (et bigrammes pour « new york », « cape town »)."""
        words = [w for w in normalize(text).replace("'", " ").replace("-", " ").split() if len(w) >= 4]
        grams = words + [f"{a} {b}" for a, b in zip(words, words[1:])]
        out = []
        for g in grams:
            m = process.extractOne(g, self.keys, scorer=fuzz.ratio, score_cutoff=threshold)
            if m and abs(len(m[0]) - len(g)) <= 2 and self.names[m[0]] not in out:
                out.append(self.names[m[0]])
        return out

    def get(self, city_id: int) -> City | None:
        return self.by_id.get(city_id)

    def lookup(self, text: str) -> City | None:
        hits = self.exact_in_text(text) or [(i, "") for i in self.fuzzy_in_text(text)]
        return self.by_id.get(hits[0][0]) if hits else None


def all_cities(s: Session) -> list[City]:
    return s.query(City).order_by(City.name).all()


def city_index(s: Session) -> CityIndex:
    return CityIndex(all_cities(s))


def city_places(s: Session, city_id: int, *, categories: set[str] | None = None) -> list[Place]:
    q = s.query(Place).filter(Place.city_id == city_id)
    if categories:
        q = q.filter(Place.category.in_(categories))
    return q.order_by(Place.popularity.desc(), Place.name).all()


def city_climate(s: Session, city_id: int) -> list[Climate]:
    return s.query(Climate).filter_by(city_id=city_id).order_by(Climate.month).all()


def city_transport(s: Session, city_id: int) -> list[Transport]:
    return s.query(Transport).filter_by(city_id=city_id).all()


def city_culture(s: Session, city_id: int, kind: str | None = None) -> list[Culture]:
    q = s.query(Culture).filter_by(city_id=city_id)
    return (q.filter_by(kind=kind) if kind else q).all()


def convert(eur: float | None, currency: str, rates: dict[str, float]) -> float | None:
    if eur is None:
        return None
    return round(eur * rates.get(currency.upper(), 1.0), 0)


def to_eur(amount: float, currency: str, rates: dict[str, float]) -> float:
    return amount / rates.get(currency.upper(), 1.0)
