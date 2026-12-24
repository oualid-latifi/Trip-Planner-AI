"""Génération et modification d'itinéraires à partir des lieux de la base (aucun lieu inventé)."""
from __future__ import annotations

import math
import re
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy.orm import Session

from ..config import settings
from ..db import City, Place
from . import hours
from .catalog import convert, to_eur
from .recommend import INTEREST_MAP

PACE_COUNT = {"relaxed": 2, "balanced": 3, "intense": 4}
PRICE_EUR = {0: 0.0, 1: 4.0, 2: 10.0, 3: 25.0, 4: 45.0}        # estimation par personne selon le niveau de prix du lieu
NON_ATTRACTION = {"restaurant", "cafe", "hotel"}
L = {
    "en": {"day": "Day {n}", "lunch": "Lunch", "dinner": "Dinner", "free": "Free time in {city}",
           "free_desc": "Explore at your own pace (no specific place in my data for this slot).",
           "hours": "Opening hours (OSM): {h}.", "hours_unknown": "Opening hours unknown: check before going.",
           "meal_generic": "Local restaurant (to choose on site)", "relax": "Rest and free time", "relax_desc": "Added to lighten the day.",
           "cafe": "Café break"},
    "fr": {"day": "Jour {n}", "lunch": "Déjeuner", "dinner": "Dîner", "free": "Temps libre à {city}",
           "free_desc": "À explorer librement (aucun lieu précis dans ma base pour ce créneau).",
           "hours": "Horaires (OSM) : {h}.", "hours_unknown": "Horaires inconnus : à vérifier avant d'y aller.",
           "meal_generic": "Restaurant local (à choisir sur place)", "relax": "Repos et temps libre", "relax_desc": "Ajouté pour alléger la journée.",
           "cafe": "Pause café"},
}


def dist_km(a, b) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1.0, h)))


def fmt(m: int) -> str:
    m = int(m) % 1440
    return f"{m // 60:02d}:{m % 60:02d}"


def hm(t: str | None, default: int = 540) -> int:
    if not t:
        return default
    try:
        h, mm = t.split(":")[:2]
        return int(h) * 60 + int(mm)
    except ValueError:
        return default


@dataclass
class Ctx:
    """Paramètres communs à la génération et à la modification."""
    city: City
    travelers: int
    interests: list[str]
    lang: str
    currency: str
    daily_eur: float          # budget journalier par personne retenu (EUR)

    @property
    def rate(self) -> float:
        return settings.eur_rates.get(self.currency.upper(), 1.0)

    def money(self, eur: float) -> float:
        return round(eur * self.rate, 1)


def _interest_bonus(p: Place, interests: list[str]) -> float:
    for it in interests:
        tags, cats = INTEREST_MAP.get(it, (set(), set()))
        if p.app_category in cats or set(p.tags or []) & tags:
            return 1.0
    return 0.0


def _score(p: Place, interests: list[str]) -> float:
    return 0.55 * min(1.0, (p.popularity or 0) / 0.6) + 0.45 * _interest_bonus(p, interests)


def _cost_pp(p: Place) -> float:
    return PRICE_EUR.get(p.price_level if p.price_level is not None else 1, 4.0)


def _cluster(places: list[Place], k: int, per: int) -> list[list[Place]]:
    """k groupes géographiques d'au plus `per` lieux : graines éloignées, puis affectation gloutonne sous capacité."""
    if k <= 1:
        return [places[:per]]
    seeds = [places[0]]
    while len(seeds) < min(k, len(places)):
        far = max((p for p in places if p not in seeds),
                  key=lambda p: min(dist_km((p.latitude, p.longitude), (s.latitude, s.longitude)) for s in seeds))
        seeds.append(far)
    groups: list[list[Place]] = [[] for _ in range(k)]
    pairs = sorted(((dist_km((p.latitude, p.longitude), (s.latitude, s.longitude)), i, p)
                    for p in places for i, s in enumerate(seeds)), key=lambda x: (x[0], x[2].name))
    placed: set[int] = set()
    for _, i, p in pairs:
        if p.id in placed or len(groups[i]) >= per:
            continue
        groups[i].append(p)
        placed.add(p.id)
    return groups


def _order(group: list[Place]) -> list[Place]:
    """Plus proche voisin en partant du lieu le plus populaire : limite les déplacements."""
    if not group:
        return []
    rest = sorted(group, key=lambda p: (-(p.popularity or 0), p.name))
    path = [rest.pop(0)]
    while rest:
        last = path[-1]
        nxt = min(rest, key=lambda p: dist_km((last.latitude, last.longitude), (p.latitude, p.longitude)))
        rest.remove(nxt)
        path.append(nxt)
    return path


def _activity(p: Place, start: int, c: Ctx) -> dict:
    t = L[c.lang]
    h = t["hours"].format(h=p.opening_hours) if p.opening_hours else t["hours_unknown"]
    return {"name": p.name, "description": f"{p.description or ''} {h}".strip(), "locationName": f"{p.name}, {c.city.name}",
            "latitude": p.latitude, "longitude": p.longitude, "startTime": fmt(start), "durationMinutes": p.visit_minutes or 60,
            "estimatedCost": c.money(_cost_pp(p) * c.travelers), "category": p.app_category}


def _meal(kind: str, start: int, c: Ctx, near: tuple[float, float] | None, pool: list[Place], used: set[str]) -> dict:
    t = L[c.lang]
    share = 0.2 if kind == "lunch" else 0.28
    cost = c.money(c.daily_eur * share * c.travelers)
    cands = [p for p in pool if p.category in ("restaurant", "cafe") and p.name not in used and p.latitude is not None]
    chosen = None
    if cands:
        if near:
            chosen = min(cands, key=lambda p: (dist_km(near, (p.latitude, p.longitude)) - 1.5 * (p.popularity or 0), p.name))
        else:
            chosen = max(cands, key=lambda p: (p.popularity or 0, p.name))
    base = {"startTime": fmt(start), "durationMinutes": 75 if kind == "lunch" else 90, "category": "FOOD", "estimatedCost": cost}
    if chosen:
        used.add(chosen.name)
        h = t["hours"].format(h=chosen.opening_hours) if chosen.opening_hours else t["hours_unknown"]
        return {**base, "name": f"{t[kind]} — {chosen.name}", "description": f"{chosen.description or ''} {h}".strip(),
                "locationName": f"{chosen.name}, {c.city.name}", "latitude": chosen.latitude, "longitude": chosen.longitude}
    return {**base, "name": f"{t[kind]} — {t['meal_generic']}", "description": "", "locationName": c.city.name,
            "latitude": None, "longitude": None}


def _free_slot(c: Ctx, start: int = 600, minutes: int = 180) -> dict:
    t = L[c.lang]
    return {"name": t["free"].format(city=c.city.name), "description": t["free_desc"], "locationName": c.city.name,
            "latitude": c.city.latitude, "longitude": c.city.longitude, "startTime": fmt(start), "durationMinutes": minutes,
            "estimatedCost": 0.0, "category": "RELAX"}


def generate(s: Session, city: City, *, days: int, start_date: date | None, budget_total: float | None, currency: str, travelers: int,
             interests: list[str], pace: str, lang: str) -> tuple[dict, list[str]]:
    notes: list[str] = []
    budget_eur = to_eur(budget_total, currency, settings.eur_rates) if budget_total is not None else None
    if budget_eur is None:
        notes.append("assume_budget")
        daily = city.budget_medium
    else:
        daily = budget_eur / (days * max(1, travelers))
        if daily < city.budget_low * 0.9:
            notes.append("very_low")
        daily = max(5.0, min(daily, city.budget_high))
    c = Ctx(city, travelers, interests, lang, currency, daily)
    allp = [p for p in s.query(Place).filter_by(city_id=city.id).all() if p.latitude is not None]
    attractions = sorted((p for p in allp if p.category not in NON_ATTRACTION), key=lambda p: (-_score(p, interests), p.name))
    if "very_low" in notes:                       # budget très serré : lieux gratuits/pas chers d'abord
        attractions.sort(key=lambda p: (_cost_pp(p) > 4, -_score(p, interests), p.name))
    per = PACE_COUNT.get(pace, 3)
    pool = attractions[:days * per]
    if len(attractions) < days * per:
        notes.append(f"few_places:{len(attractions)}")
    if days >= 10:
        notes.append("long_trip")
    groups = _cluster(pool, days, per) if pool else [[] for _ in range(days)]
    groups.sort(key=lambda g: -max([(p.popularity or 0) for p in g] or [0]))
    used_meals: set[str] = set()
    t = L[lang]
    allowance = daily * 0.5 * travelers           # part du budget journalier pour activités + repas
    out_days = []
    for n in range(1, days + 1):
        g = _order(groups[n - 1]) if n - 1 < len(groups) else []
        wd = (start_date + timedelta(days=n - 1)).weekday() if start_date else None
        cur = 600 if pace == "relaxed" else 540
        acts: list[dict] = []
        lunch_done, pos = False, None
        for p in g:
            dur = p.visit_minutes or 60
            if not lunch_done and cur + dur > 13 * 60 + 30:
                ls = max(cur, 12 * 60 + 30)
                acts.append(_meal("lunch", ls, c, pos, allp, used_meals))
                cur, lunch_done = ls + 75 + 15, True
            if cur > 18 * 60:
                break
            if hours.is_open(p.opening_hours, wd, cur, dur) is False:
                continue                           # fermé à ce créneau : écarté (jamais présenté comme ouvert)
            acts.append(_activity(p, cur, c))
            pos = (p.latitude, p.longitude)
            cur += dur + 20
        if not lunch_done:
            acts.append(_meal("lunch", 12 * 60 + 30 if cur <= 12 * 60 + 30 else cur, c, pos, allp, used_meals))
        acts.append(_meal("dinner", 19 * 60 + 30, c, pos, allp, used_meals))
        if not any(a["category"] != "FOOD" for a in acts):
            acts.append(_free_slot(c, 600 if not lunch_done else 14 * 60))
        acts.sort(key=lambda a: hm(a["startTime"]))
        _fit_budget(acts, allowance_eur=allowance, c=c)
        out_days.append({"dayNumber": n, "title": t["day"].format(n=n) + (f" — {g[0].name}" if g else ""), "activities": acts})
    total = daily * days * travelers
    return {"title": f"{city.name} — {days}" + (" jours" if lang == "fr" else " days"), "destination": city.name,
            "estimatedBudget": round(total * c.rate, 0), "days": out_days}, notes


def _fit_budget(acts: list[dict], *, allowance_eur: float, c: Ctx):
    """Garde le coût du jour (activités + repas) sous la part du budget journalier : les attractions payantes les plus chères sautent d'abord."""
    def total():
        return sum((a["estimatedCost"] or 0) for a in acts) / c.rate
    while total() > allowance_eur:
        paid = [a for a in acts if a["category"] != "FOOD" and (a["estimatedCost"] or 0) > 0]
        if not paid:
            for a in acts:                       # dernier recours : repas plus modestes (street food)
                if a["category"] == "FOOD":
                    a["estimatedCost"] = round((a["estimatedCost"] or 0) * 0.7, 1)
            break
        acts.remove(max(paid, key=lambda a: a["estimatedCost"]))


# ----------------------------------------------------------------------------- modification

_NUM = r"(\d{1,2})"


def parse_instruction(text: str) -> list[dict]:
    t = text.lower()
    ops: list[dict] = []
    m = re.search(rf"(?:swap|exchange|switch|échange|echange|inverse)\w*\s+(?:the\s+)?(?:day|jour)\s*{_NUM}\s+(?:and|with|et|avec)\s+(?:the\s+)?(?:day|jour)\s*{_NUM}", t)
    if m:
        ops.append({"op": "swap_days", "a": int(m.group(1)), "b": int(m.group(2))})
    day = re.search(rf"(?:day|jour|journée|journee)\s*{_NUM}", t)
    day_ref = int(day.group(1)) if day else None
    beach = bool(re.search(r"beach|plage", t))
    if not beach and re.search(r"((add|ajoute|include|rajoute)\w*\s+(?:one |a |an |1 |un |une )?(?:more |extra |additional |autre |de plus )?(?:day|jour|journée)(?!\s*\d)"
                                r"|one more day|extra day|jour de plus|journée de plus|journee de plus|un jour supplémentaire)", t):
        ops.append({"op": "add_day"})
    if re.search(r"(shorten|raccourci|remove the last day|supprime le dernier jour|enlève le dernier jour|enleve le dernier jour|one day less|un jour de moins)", t):
        ops.append({"op": "remove_last_day"})
    if re.search(r"(beach day|journée plage|journee plage|day at the beach|jour de plage)", t):
        ops.append({"op": "add_beach"})
    if re.search(r"(cheaper|less expensive|reduce (the|my) (budget|cost)|lower the cost|moins cher|réduis le budget|reduis le budget|"
                 r"baisse le coût|baisse le cout|réduire le budget|reduire le budget)", t):
        ops.append({"op": "cheaper"})
    if not beach and re.search(r"(relax|tranquille|less tiring|moins fatigant|lighter|lighten|allège|allege|plus calme|too busy|trop chargé|trop charge|"
                               r"fewer activities|moins d'activités|moins d'activites|slower|moins chargé)", t):
        ops.append({"op": "relax", "day": day_ref})
    if re.search(r"(more food|food spots|more restaurants|endroits pour manger|plus de restaurants|(add|ajoute)\w* .*(restaurant|food|café|cafe))", t) \
            and not re.search(r"(replace|remplace|change)", t):
        ops.append({"op": "add_food", "day": day_ref})
    kw = re.search(r"(museum|musée|musee|market|marché|marche|souk|park|parc|garden|jardin|restaurant|first activity|première activité|premiere activite|"
                   r"last activity|dernière activité|derniere activite|palace|palais)", t)
    if re.search(r"(replace|swap the|remplace|change the|change le|change la|échange l|echange l)", t) and not any(o["op"] == "swap_days" for o in ops):
        ops.append({"op": "replace", "target": kw.group(1) if kw else None, "day": day_ref,
                    "outdoor": bool(re.search(r"(outdoor|outdoors|plein air|extérieur|exterieur|nature)", t))})
    if re.search(r"(remove|drop|delete|supprime|enlève|enleve|retire)", t) and not any(o["op"] == "remove_last_day" for o in ops):
        ops.append({"op": "remove", "target": kw.group(1) if kw else None, "day": day_ref})
    return ops


_KIND_WORDS = {"museum": ["museum", "musée", "musee"], "musée": ["museum", "musée", "musee"], "musee": ["museum", "musée", "musee"],
               "market": ["market", "marché", "souk"], "marché": ["market", "marché", "souk"], "marche": ["market", "marché", "souk"], "souk": ["market", "souk"],
               "park": ["park", "parc", "garden", "jardin"], "parc": ["park", "parc", "garden", "jardin"], "garden": ["garden", "jardin", "park"],
               "jardin": ["garden", "jardin"], "palace": ["palace", "palais"], "palais": ["palace", "palais"], "restaurant": ["restaurant"]}


def _find_place(s: Session, city_id: int, name: str) -> Place | None:
    return s.query(Place).filter_by(city_id=city_id, name=name).first()


def _matches(s: Session, city_id: int, a: dict, words: list[str]) -> bool:
    pl = _find_place(s, city_id, a["name"])
    blob = f"{a['name']} {a.get('description') or ''} {pl.category if pl else ''}".lower()
    return any(w in blob for w in words)


def modify(s: Session, itinerary: dict, instruction: str, *, currency: str, travelers: int, interests: list[str], lang: str
           ) -> tuple[dict, list[str], list[str]]:
    """Applique UNIQUEMENT les opérations demandées. Retourne (itinéraire, résumé des changements, opérations reconnues)."""
    it = {**itinerary, "days": [{**d, "activities": [dict(a) for a in d["activities"]]} for d in itinerary["days"]]}
    ops = parse_instruction(instruction)
    if not ops:
        return it, [], []
    city = s.query(City).filter(City.name == it["destination"]).first()
    if not city:
        return it, ["unknown_city"], [o["op"] for o in ops]
    fr = lang == "fr"
    c = Ctx(city, travelers, interests, lang, currency, city.budget_medium)
    changes: list[str] = []
    used = {a["name"] for d in it["days"] for a in d["activities"]}
    allp = [p for p in s.query(Place).filter_by(city_id=city.id).all() if p.latitude is not None]

    def day_obj(n):
        return next((d for d in it["days"] if d["dayNumber"] == n), None)

    def here(a):
        return (a["latitude"] or city.latitude, a["longitude"] or city.longitude)

    for op in ops:
        kind = op["op"]
        if kind == "cheaper":
            threshold = 8 * max(1, travelers) * c.rate * 0.5
            for d in it["days"]:
                for a in d["activities"]:
                    if a["category"] == "FOOD":
                        a["estimatedCost"] = round((a.get("estimatedCost") or 0) * 0.75, 1)
                    elif (a.get("estimatedCost") or 0) > threshold:
                        free = [p for p in allp if p.category not in NON_ATTRACTION and p.name not in used and _cost_pp(p) == 0]
                        free.sort(key=lambda p: dist_km(here(a), (p.latitude, p.longitude)))
                        if free:
                            used.discard(a["name"])
                            used.add(free[0].name)
                            a.update(_activity(free[0], hm(a["startTime"]), c))
                        else:
                            a["estimatedCost"] = round(a["estimatedCost"] * 0.5, 1)
            it["estimatedBudget"] = round((it.get("estimatedBudget") or 0) * 0.8, 0)
            changes.append("Coûts réduits : activités payantes remplacées par des options gratuites quand possible, repas -25 %." if fr
                           else "Costs reduced: paid activities swapped for free options where possible, meals -25%.")
        elif kind == "relax":
            targets = [day_obj(op["day"])] if op.get("day") else it["days"]
            for d in [x for x in targets if x]:
                real = [a for a in d["activities"] if a["category"] != "FOOD" and a["name"] != L[lang]["relax"]]
                if len(real) > 1:
                    last = real[-1]
                    d["activities"].remove(last)
                    used.discard(last["name"])
                    d["activities"].append({"name": L[lang]["relax"], "description": L[lang]["relax_desc"], "locationName": it["destination"],
                                            "latitude": None, "longitude": None, "startTime": last["startTime"], "durationMinutes": 120,
                                            "estimatedCost": 0.0, "category": "RELAX"})
                    d["activities"].sort(key=lambda a: hm(a["startTime"]))
                    changes.append(f"Jour {d['dayNumber']} allégé : « {last['name']} » remplacé par du temps libre." if fr
                                   else f"Day {d['dayNumber']} lightened: “{last['name']}” replaced by free time.")
        elif kind == "add_day":
            n = len(it["days"]) + 1
            attr = sorted((p for p in allp if p.category not in NON_ATTRACTION and p.name not in used), key=lambda p: (-_score(p, interests), p.name))
            chosen = _order(attr[:3])
            acts, cur = [], 540
            for p in chosen:
                acts.append(_activity(p, cur, c))
                used.add(p.name)
                cur += (p.visit_minutes or 60) + 20
            near = (chosen[-1].latitude, chosen[-1].longitude) if chosen else None
            acts.append(_meal("lunch", max(cur, 750), c, near, allp, set()))
            if not chosen:
                acts.append(_free_slot(c))
            acts.sort(key=lambda a: hm(a["startTime"]))
            it["days"].append({"dayNumber": n, "title": L[lang]["day"].format(n=n) + (f" — {chosen[0].name}" if chosen else ""), "activities": acts})
            per_day = (it.get("estimatedBudget") or 0) / max(1, n - 1)
            it["estimatedBudget"] = round((it.get("estimatedBudget") or 0) + per_day, 0)
            changes.append(f"Jour {n} ajouté." if fr else f"Day {n} added.")
        elif kind == "remove_last_day":
            if len(it["days"]) > 1:
                gone = it["days"].pop()
                per_day = (it.get("estimatedBudget") or 0) / (len(it["days"]) + 1)
                it["estimatedBudget"] = round((it.get("estimatedBudget") or 0) - per_day, 0)
                changes.append(f"Dernier jour (jour {gone['dayNumber']}) supprimé." if fr else f"Last day (day {gone['dayNumber']}) removed.")
        elif kind == "swap_days":
            a, b = day_obj(op["a"]), day_obj(op["b"])
            if a and b:
                a["activities"], b["activities"] = b["activities"], a["activities"]
                tail_a, tail_b = _tail(itinerary, op["a"]), _tail(itinerary, op["b"])
                a["title"] = L[lang]["day"].format(n=a["dayNumber"]) + (f" — {tail_b}" if tail_b else "")
                b["title"] = L[lang]["day"].format(n=b["dayNumber"]) + (f" — {tail_a}" if tail_a else "")
                changes.append(f"Jours {op['a']} et {op['b']} échangés." if fr else f"Days {op['a']} and {op['b']} swapped.")
        elif kind in ("replace", "remove"):
            target = op.get("target")
            words = _KIND_WORDS.get(target, [target]) if target else []
            scope = [day_obj(op["day"])] if op.get("day") else it["days"]
            done = False
            for d in [x for x in scope if x]:
                acts = d["activities"]
                if target in ("first activity", "première activité", "premiere activite"):
                    cands = [a for a in acts if a["category"] != "FOOD"][:1]
                elif target in ("last activity", "dernière activité", "derniere activite"):
                    cands = [a for a in acts if a["category"] != "FOOD"][-1:]
                elif words:
                    cands = [a for a in acts if (a["category"] != "FOOD" or target == "restaurant") and _matches(s, city.id, a, words)]
                else:
                    cands = []
                if not cands:
                    continue
                a = cands[0]
                if kind == "remove":
                    acts.remove(a)
                    used.discard(a["name"])
                    changes.append(f"« {a['name']} » supprimé (jour {d['dayNumber']})." if fr else f"“{a['name']}” removed (day {d['dayNumber']}).")
                    done = True
                    break
                old = _find_place(s, city.id, a["name"])
                pool = [p for p in allp if p.category not in NON_ATTRACTION and p.name not in used and (not old or p.category != old.category)]
                if op.get("outdoor"):
                    pool = [p for p in pool if p.indoor is False] or pool
                if not pool:
                    continue
                p = min(pool, key=lambda p: dist_km(here(a), (p.latitude, p.longitude)) - 2 * (p.popularity or 0))
                used.discard(a["name"])
                used.add(p.name)
                a.update(_activity(p, hm(a["startTime"]), c))
                changes.append(f"Jour {d['dayNumber']} : remplacé par « {p.name} »." if fr else f"Day {d['dayNumber']}: replaced with “{p.name}”.")
                done = True
                break
            if not done:
                changes.append("Je n'ai trouvé aucune activité correspondante à modifier." if fr else "I couldn't find a matching activity to change.")
        elif kind == "add_food":
            targets = [day_obj(op["day"])] if op.get("day") else it["days"]
            for d in [x for x in targets if x]:
                near = next(((a["latitude"], a["longitude"]) for a in d["activities"] if a["latitude"]), None)
                cafes = [p for p in allp if p.category in ("cafe", "restaurant") and p.name not in used
                         and f"{L[lang]['lunch']} — {p.name}" not in used]
                if cafes:
                    m = _meal("lunch", 16 * 60, c, near, cafes, set())
                    m["name"] = m["name"].replace(L[lang]["lunch"], L[lang]["cafe"])
                    m["durationMinutes"] = 45
                    m["estimatedCost"] = round((m["estimatedCost"] or 0) * 0.4, 1)
                    d["activities"].append(m)
                    d["activities"].sort(key=lambda a: hm(a["startTime"]))
                    used.add(m["name"])
                    changes.append(f"Adresse ajoutée au jour {d['dayNumber']} : {m['name']}." if fr else f"Food spot added on day {d['dayNumber']}: {m['name']}.")
        elif kind == "add_beach":
            beaches = [p for p in allp if p.category == "beach" and p.name not in used]
            if not beaches:
                changes.append("Aucune plage dans ma base pour cette ville : je n'ai rien ajouté." if fr else "No beach in my data for this city, so I added nothing.")
            else:
                n, p = len(it["days"]) + 1, beaches[0]
                used.add(p.name)
                acts = [_activity(p, 600, c), _meal("lunch", 13 * 60, c, (p.latitude, p.longitude), allp, set())]
                it["days"].append({"dayNumber": n, "title": L[lang]["day"].format(n=n) + f" — {p.name}", "activities": acts})
                changes.append(f"Journée plage ajoutée (jour {n})." if fr else f"Beach day added (day {n}).")
    return it, changes, [o["op"] for o in ops]


def _tail(original: dict, day_number: int) -> str:
    d = next((x for x in original["days"] if x["dayNumber"] == day_number), None)
    return d["title"].split(" — ", 1)[1] if d and " — " in d["title"] else ""
