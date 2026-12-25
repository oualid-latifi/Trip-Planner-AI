"""Routes /v1 du moteur."""
from __future__ import annotations

from fastapi import APIRouter, Query

from .config import settings
from .db import City, session
from .errors import EngineError
from .services import catalog

router = APIRouter()


def city_summary(c: City) -> dict:
    return {
        "id": c.id, "slug": c.slug, "name": c.name, "country": c.country, "countryCode": c.country_code,
        "latitude": c.latitude, "longitude": c.longitude, "description": c.description, "languages": c.languages,
        "currency": c.currency, "timezone": c.timezone, "bestMonths": c.best_months, "tags": c.tags,
        "dailyBudgetEur": {"low": c.budget_low, "medium": c.budget_medium, "high": c.budget_high, "isEstimate": True},
        "source": {"name": c.source, "url": c.source_url, "updatedAt": c.updated_at},
    }


@router.get("/cities")
def list_cities(q: str | None = Query(default=None, max_length=100), country: str | None = Query(default=None, max_length=2),
                limit: int = Query(default=50, ge=1, le=100), offset: int = Query(default=0, ge=0)):
    with session() as s:
        idx = catalog.city_index(s)
        cities = list(idx.by_id.values())
        if country:
            cities = [c for c in cities if c.country_code.lower() == country.lower()]
        if q:
            ids = {i for i, _ in idx.exact_in_text(q)} | set(idx.fuzzy_in_text(q, 80))
            cities = [c for c in cities if c.id in ids or q.lower() in c.name.lower()]
        cities.sort(key=lambda c: c.name)
        return {"total": len(cities), "items": [city_summary(c) for c in cities[offset:offset + limit]]}


@router.get("/cities/{city_id}")
def get_city(city_id: int):
    with session() as s:
        c = s.get(City, city_id)
        if not c:
            raise EngineError(404, "CITY_NOT_FOUND", f"Ville {city_id} inconnue")
        d = city_summary(c)
        d["aliases"] = c.aliases
        d["population"] = c.population
        d["topPlaces"] = [{"name": p.name, "category": p.category, "latitude": p.latitude, "longitude": p.longitude,
                           "openingHours": p.opening_hours, "priceLevel": p.price_level, "visitMinutes": p.visit_minutes}
                          for p in catalog.city_places(s, c.id)[:15]]
        d["climate"] = [{"month": r.month, "tempMeanC": r.temp_mean_c, "tempMaxC": r.temp_max_c, "precipMm": r.precip_mm,
                         "rainyDays": r.rainy_days} for r in catalog.city_climate(s, c.id)]
        d["transport"] = [{"mode": t.mode, "name": t.name, "details": t.details} for t in catalog.city_transport(s, c.id)]
        return d


# ----------------------------------------------------------------------------- conversation, itinéraires, recommandations
from datetime import date  # noqa: E402

from .schemas import (ChatRequest, ChatResponse, GenerateRequest, ItineraryOut, ModifyRequest, RecommendRequest,  # noqa: E402
                      Recommendation)
from .services import dialog, itinerary as itin, recommend as reco  # noqa: E402


def _interests(values: list[str]) -> list[str]:
    """« plage », « culture »... -> clés canoniques du moteur ; mot inconnu conservé tel quel."""
    from .nlu.entities import extract_interests
    out: list[str] = []
    for v in values:
        out += extract_interests(v) or [v.lower()]
    return list(dict.fromkeys(out))


@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    with session() as s:
        return dialog.handle_chat(s, req)


@router.post("/itineraries/generate")
def generate(req: GenerateRequest):
    with session() as s:
        idx = catalog.city_index(s)
        city = idx.lookup(req.destination)
        if not city:
            raise EngineError(404, "CITY_NOT_FOUND", f"Ville « {req.destination} » absente de la base du moteur",
                              {"available": sorted(c.name for c in idx.by_id.values())})
        start = date.fromisoformat(req.startDate) if req.startDate else None
        budget = None if req.budget is None else dialog.to_mad(req.budget, req.currency)     # sortie toujours en dirhams
        data, notes = itin.generate(s, city, days=req.days, start_date=start, budget_total=budget, currency="MAD",
                                    travelers=req.travelers, interests=_interests(req.interests), pace=req.pace, lang=req.language)
        reply = dialog.itinerary_reply(city, data, notes, req.language, "MAD", req.travelers, req.days)
        return {"reply": reply, "itinerary": ItineraryOut(**data), "notes": notes, "city": city.name}


@router.post("/itineraries/modify")
def modify(req: ModifyRequest):
    with session() as s:
        data = req.itinerary.model_dump()
        new, changes, ops = itin.modify(s, data, req.instruction, currency="MAD", travelers=req.travelers,
                                        interests=_interests(req.interests), lang=req.language)
        if not ops:
            raise EngineError(422, "INSTRUCTION_NOT_UNDERSTOOD", "Instruction non reconnue", {"examples": ["make day 2 more relaxed", "replace the museum", "make it cheaper", "add one day"]})
        text = dialog.dh(("Modifié. " if req.language == "fr" else "Updated. ") + " ".join(changes))
        return {"reply": text.strip(), "itinerary": ItineraryOut(**new), "changes": changes, "operations": ops}


@router.post("/recommendations", response_model=list[Recommendation])
def recommendations(req: RecommendRequest):
    from .nlu.entities import extract_dates
    month = req.month or (extract_dates(req.period).get("month") if req.period else None)
    with session() as s:
        res = reco.recommend(s, budget_total=None if req.budget is None else dialog.to_mad(req.budget, req.currency), currency="MAD", days=req.days, travelers=req.travelers,
                             interests=_interests(req.interests), month=month, style=req.style, limit=req.limit, lang=req.language)
        return reco.to_payload(res, "MAD")
