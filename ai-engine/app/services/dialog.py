"""Gestionnaire de dialogue : intention + entités + contexte -> réponse construite à partir des données (jamais inventée)."""
from __future__ import annotations

import logging
import re
from datetime import date

from sqlalchemy.orm import Session

from ..config import settings
from ..db import City
from ..nlu import entities as ent_mod
from ..nlu import intents as intent_mod
from ..nlu.embeddings import normalize
from ..schemas import ChatRequest, ChatResponse, ItineraryOut, SourceOut
from . import catalog, i18n, itinerary as itin, ollama, recommend as reco, retrieval
from .i18n import MONTH_NAMES, pick, quick

log = logging.getLogger("engine.dialog")

CITY_INTENTS = {"city_info", "culture", "food", "attractions", "transport", "weather", "budget", "create_itinerary"}
LANG_NAMES = {
    "en": {"ar": "Arabic", "fr": "French", "ber": "Berber", "es": "Spanish", "pt": "Portuguese", "it": "Italian", "nl": "Dutch", "de": "German",
           "cs": "Czech", "el": "Greek", "tr": "Turkish", "th": "Thai", "ja": "Japanese", "en": "English", "af": "Afrikaans", "zu": "Zulu",
           "zh": "Chinese", "ms": "Malay", "ta": "Tamil"},
    "fr": {"ar": "arabe", "fr": "français", "ber": "berbère", "es": "espagnol", "pt": "portugais", "it": "italien", "nl": "néerlandais",
           "de": "allemand", "cs": "tchèque", "el": "grec", "tr": "turc", "th": "thaï", "ja": "japonais", "en": "anglais", "af": "afrikaans",
           "zu": "zoulou", "zh": "chinois", "ms": "malais", "ta": "tamoul"},
}
CULTURE_KINDS = [(r"dress|wear|cloth|habill|vestiment|tenue|porter", ["dress"]), (r"tip|pourboire", ["etiquette"]),
                 (r"festival|holiday|férié|ferie|fête|fete|celebrat|ramadan|eid", ["festivals", "religion_holidays"]),
                 (r"phrase|word|mot|expression|langue|salu|greet|hello|bonjour", ["phrases"]),
                 (r"safe|safety|sûr|sur |sécurité|securite|danger|scam|arnaque", ["safety"]),
                 (r"relig|mosque|mosquée|pray|prière", ["religion_holidays"])]
TOPIC_FOR = {"city_info": ["overview"], "attractions": ["attractions", "activities"], "food": ["food"], "transport": ["transport"],
             "weather": ["weather"], "culture": ["culture", "safety"], "budget": ["practical", "accommodation"]}


class Turn:
    """Tout ce qui est produit pour une réponse."""

    def __init__(self, reply: str, suggestions: list[str] | None = None, sources: list[SourceOut] | None = None, itinerary: dict | None = None,
                 replace: bool = False):
        self.reply, self.suggestions, self.itinerary = reply, suggestions or [], itinerary
        self.sources, self.replace = sources or [], replace


COUNTRY_FR = {"Morocco": "Maroc", "Spain": "Espagne", "Italy": "Italie", "Germany": "Allemagne", "Greece": "Grèce", "Turkey": "Turquie", "Egypt": "Égypte",
              "Tunisia": "Tunisie", "United Arab Emirates": "Émirats arabes unis", "Thailand": "Thaïlande", "Japan": "Japon", "United States": "États-Unis",
              "Brazil": "Brésil", "South Africa": "Afrique du Sud", "Mexico": "Mexique", "Singapore": "Singapour", "Netherlands": "Pays-Bas",
              "United Kingdom": "Royaume-Uni", "Austria": "Autriche", "Czechia": "Tchéquie"}


def _trim(text: str, n: int = 420) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= n:
        return text
    cut = text[:n].rsplit(" ", 1)[0]
    return cut + "…"


def _months(lst: list[int], lang: str) -> str:
    return ", ".join(MONTH_NAMES[lang][m - 1] for m in lst) if lst else ("inconnu" if lang == "fr" else "unknown")


def _examples(idx: catalog.CityIndex, n: int = 8) -> str:
    return ", ".join(sorted(c.name for c in idx.by_id.values())[:n]) + ", …"


def _city_sources(c: City) -> list[SourceOut]:
    return [SourceOut(source=c.source, url=c.source_url)]


def _is_followup_answer(msg: str) -> bool:
    return len(msg.split()) <= 6


def _bare_number(msg: str) -> int | None:
    m = re.fullmatch(r"\s*(\d{1,2})\s*(?:days?|jours?|j)?\s*[.!]?\s*", msg.lower())
    return int(m.group(1)) if m else None


def handle_chat(s: Session, req: ChatRequest) -> ChatResponse:
    idx = catalog.city_index(s)
    msg = req.message
    lang = req.language or intent_mod.detect_language(msg)
    if lang == "ar":
        lang = "fr" if req.context.get("language") == "fr" else "en"   # arabe non encore pris en charge : repli (voir README)
    seed = len(req.history)
    ctx = {k: v for k, v in req.context.items()}
    ent = ent_mod.extract(msg, idx)
    _to_dirhams_ctx(ctx)
    intent, conf, _ = intent_mod.classify(msg)
    pending = ctx.get("pending")
    notes: list[str] = []

    # --- réponse à une question posée au tour précédent (« 3 days », « Marrakech »)
    if pending == "days" and (_bare_number(msg) or ent.get("days")):
        ent["days"] = _bare_number(msg) or ent["days"]
        intent, conf = ctx.get("last_intent", "create_itinerary"), 1.0
    elif pending in ("city", "city2") and (ent.get("city") or ent.get("unknown_city")) and _is_followup_answer(msg):
        intent, conf = ctx.get("last_intent", "city_info"), 1.0
    elif pending == "city2" and ent.get("city"):
        intent, conf = "compare_cities", 1.0

    # --- règles qui corrigent le classifieur
    two = ent.get("cities") or []
    if len(two) >= 2 and re.search(r"\b(or|ou|vs|versus|compare|comparer|than|que|contre|between|entre|difference|différence)\b", msg.lower()):
        intent, conf = "compare_cities", max(conf, 0.9)
    if intent == "out_of_scope" and ent.get("unknown_city") and not ent.get("city"):
        intent = "city_info"                      # « parle-moi de Narnia » : ville inconnue, pas hors-sujet
    if intent == "out_of_scope" and (ent.get("city") or ent.get("days")) and conf < 0.75:
        intent = ctx.get("last_intent") if ctx.get("last_intent") in CITY_INTENTS else "city_info"
    if ent.get("city") and len(msg.split()) <= 3 and conf < 0.6 and intent not in ("greeting", "help"):
        intent = "city_info"
    if conf < settings.confidence_threshold and intent not in ("greeting", "help", "out_of_scope") and not ent.get("city"):
        text = pick("low_conf", lang, seed)
        return _wrap(Turn(text, quick("unknown", lang)), intent, conf, ent, ctx, lang)

    correction = bool(re.match(r"^\s*(no\b|non\b|actually|en fait|plut[oô]t|i meant|je voulais dire|sorry|pardon)", msg.lower()))

    # --- fusion dans le contexte (le plus récent gagne : gère corrections et changements de sujet)
    planning = intent in ("create_itinerary", "recommend_destination", "compare_cities")
    keys = ("days", "budget_amount", "currency", "interests", "travelers", "month", "style", "pace", "start_date") if intent != "modify_itinerary" else ()
    for k in keys:
        if k in ent and (k != "interests" or planning):    # « et la cuisine ? » est un sujet de question, pas un centre d'intérêt
            ctx[k] = ent[k]
    if ent.get("budget_amount") is not None:                  # toute somme saisie est convertie : l'assistant ne parle qu'en dirhams
        ctx["budget_amount"] = to_mad(ent["budget_amount"], ent.get("currency") or "MAD")
    ctx["currency"] = "MAD"
    city_from_msg = ent.get("city_id") if intent != "compare_cities" else None
    if city_from_msg:
        ctx["city"], ctx["city_id"] = ent["city"], city_from_msg
    ctx["language"] = lang

    # --- ville requise ?
    if ctx.get("city") and not ctx.get("city_id"):          # contexte fourni par Spring : seul le nom de la ville est connu
        known = idx.lookup(str(ctx["city"]))
        ctx["city_id"] = known.id if known else None
        if not known:
            ctx.pop("city")
    city: City | None = idx.get(ctx["city_id"]) if ctx.get("city_id") else None
    if intent in CITY_INTENTS and not ent.get("city_id") and ent.get("unknown_city"):
        ctx["pending"], ctx["last_intent"] = "city", intent
        t = Turn(pick("unknown_city", lang, seed, name=ent["unknown_city"], examples=_examples(idx)), quick("unknown", lang))
        return _wrap(t, intent, conf, ent, ctx, lang)
    if intent in CITY_INTENTS and city is None:
        ctx["pending"], ctx["last_intent"] = "city", intent
        return _wrap(Turn(pick("ask_city", lang, seed), [c.name for c in list(idx.by_id.values())[:4]]), intent, conf, ent, ctx, lang)

    ctx["pending"] = None
    ctx["last_intent"] = intent
    handler = {"greeting": _greeting, "help": _help, "out_of_scope": _oos, "city_info": _city_info, "attractions": _attractions, "food": _food,
               "culture": _culture, "transport": _transport, "weather": _weather, "budget": _budget, "compare_cities": _compare,
               "recommend_destination": _recommend, "create_itinerary": _create, "modify_itinerary": _modify}[intent]
    turn = handler(s, idx, city, ctx, ent, msg, lang, seed)
    if correction and turn.reply and intent not in ("greeting", "help"):
        turn.reply = ("D'accord, je corrige. " if lang == "fr" else "Sure, let me correct that. ") + turn.reply
    return _wrap(turn, intent, conf, ent, ctx, lang)


def to_mad(amount: float, currency: str | None) -> float:
    """Convertit un montant en dirhams (taux indicatifs de la configuration)."""
    cur = (currency or "MAD").upper()
    if cur == "MAD":
        return round(float(amount))
    return round(float(amount) / settings.eur_rates.get(cur, 1.0) * settings.eur_rates["MAD"])


def _to_dirhams_ctx(ctx: dict) -> None:
    """Contexte venu de Spring (budget du voyage dans sa devise) : ramené en dirhams."""
    if ctx.get("budget_amount") is not None and (ctx.get("currency") or "MAD").upper() != "MAD":
        ctx["budget_amount"] = to_mad(ctx["budget_amount"], ctx["currency"])
    ctx["currency"] = "MAD"


def dh(text: str) -> str:
    """Affichage : « MAD » devient « DH » dans les textes destinés à l'utilisateur."""
    return re.sub(r"\bMAD\b", "DH", text) if text else text


def _wrap(t: Turn, intent: str, conf: float, ent: dict, ctx: dict, lang: str) -> ChatResponse:
    reply = dh(ollama.rephrase(t.reply, lang) if settings.ollama_enabled else t.reply)
    clean = {k: v for k, v in ent.items() if not k.endswith("_id") and k != "season_months"}
    ctx_out = {k: v for k, v in ctx.items() if v is not None}
    if t.itinerary:
        ctx_out["itinerary"] = t.itinerary
    return ChatResponse(reply=reply, intent=intent, confidence=round(conf, 3), entities=clean, context=ctx_out,
                        suggestions=t.suggestions[:5], itinerary=ItineraryOut(**t.itinerary) if t.itinerary else None,
                        replaceExisting=t.replace, sources=t.sources[:4])


# ----------------------------------------------------------------------------- gestionnaires

def _greeting(s, idx, city, ctx, ent, msg, lang, seed):
    return Turn(pick("greeting", lang, seed), quick("start", lang))


def _help(s, idx, city, ctx, ent, msg, lang, seed):
    return Turn(pick("help", lang, seed), quick("start", lang))


def _oos(s, idx, city, ctx, ent, msg, lang, seed):
    return Turn(pick("oos", lang, seed), quick("start", lang))


def _snippet(s: Session, city: City, msg: str, topics: list[str], min_score: float = 0.28):
    hits = retrieval.search(s, msg, city_id=city.id, topics=topics, k=1)
    if hits and hits[0].score >= min_score:
        return _trim(hits[0].text, 380), [SourceOut(source=hits[0].source, url=hits[0].url)]
    return "", []


def _city_info(s, idx, city, ctx, ent, msg, lang, seed):
    desc = _trim(city.description or "", 480)
    if not desc:
        desc = pick("unknown_data", lang, seed, city=city.name)
    country = COUNTRY_FR.get(city.country, city.country) if lang == "fr" else city.country
    txt = pick("city_info", lang, seed, name=city.name, country=country, desc=desc)
    langs = ", ".join(LANG_NAMES[lang].get(x, x) for x in (city.languages or []))
    facts = pick("city_facts", lang, seed, langs=langs or "?", cur=city.currency or "?", months=_months(city.best_months, lang))
    return Turn(f"{txt} {facts}", quick("city", lang, days=ctx.get("days") or 3), _city_sources(city))


def _attractions(s, idx, city, ctx, ent, msg, lang, seed):
    interests = ctx.get("interests") or []
    places = [p for p in catalog.city_places(s, city.id) if p.category not in ("restaurant", "cafe", "hotel")]
    if interests:
        places.sort(key=lambda p: (-itin._score(p, interests), p.name))
    top = places[:6]
    if not top:
        return Turn(pick("unknown_data", lang, seed, city=city.name), quick("city", lang, days=3), _city_sources(city))
    items = "; ".join(f"{p.name} ({p.category.replace('_', ' ')})" for p in top)
    text = pick("attractions", lang, seed, city=city.name, items=items)
    extra, src = _snippet(s, city, msg, TOPIC_FOR["attractions"])
    return Turn(f"{text} {extra}".strip(), quick("city", lang, days=ctx.get("days") or 3),
                [SourceOut(source="OpenStreetMap", url="https://www.openstreetmap.org/")] + src)


def _food(s, idx, city, ctx, ent, msg, lang, seed):
    places = [p for p in catalog.city_places(s, city.id, categories={"restaurant", "cafe"})][:5]
    parts, src = [], [SourceOut(source="OpenStreetMap", url="https://www.openstreetmap.org/")]
    if places:
        seen, shown = set(), []
        for p in catalog.city_places(s, city.id, categories={"restaurant", "cafe"}):
            if p.name in seen:
                continue
            seen.add(p.name)
            cuis = [c.replace("_", " ") for t in (p.tags or []) for c in t.split(";")][:2]
            shown.append(p.name + (f" ({', '.join(cuis)})" if cuis else ""))
            if len(shown) == 5:
                break
        items = "; ".join(shown)
        parts.append(pick("food", lang, seed, city=city.name, items=items))
    extra, s2 = _snippet(s, city, msg, TOPIC_FOR["food"])
    if extra:
        parts.append(extra)
        src += s2
    if not parts:
        return Turn(pick("unknown_data", lang, seed, city=city.name), quick("city", lang, days=3), _city_sources(city))
    return Turn(" ".join(parts), quick("city", lang, days=ctx.get("days") or 3), src)


def _culture(s, idx, city, ctx, ent, msg, lang, seed):
    kinds: list[str] = []
    for rx, ks in CULTURE_KINDS:
        if re.search(rx, normalize(msg)):
            kinds += ks
    rows = []
    for k in (kinds or ["customs", "etiquette", "dress"]):
        rows += catalog.city_culture(s, city.id, k)[:2]
    texts = [_trim(r.text, 330) for r in rows[:3]]
    src = [SourceOut(source=r.source, url=r.source_url) for r in rows[:1]]
    if not texts:
        extra, src = _snippet(s, city, msg, TOPIC_FOR["culture"])
        texts = [extra] if extra else []
    if not texts:
        return Turn(pick("unknown_data", lang, seed, city=city.name), quick("city", lang, days=3), _city_sources(city))
    return Turn(" ".join(texts), quick("city", lang, days=ctx.get("days") or 3), src)


def _transport(s, idx, city, ctx, ent, msg, lang, seed):
    rows = catalog.city_transport(s, city.id)
    label = {"airport": ("airport", "aéroport"), "train_station": ("train station", "gare"), "bus_station": ("bus station", "gare routière")}
    items = "; ".join(f"{label[r.mode][lang == 'fr']} {r.name} ({r.details})" for r in rows[:5])
    parts, src = [], [SourceOut(source="OpenStreetMap", url="https://www.openstreetmap.org/")]
    if items:
        parts.append(pick("transport", lang, seed, city=city.name, items=items))
    extra, s2 = _snippet(s, city, msg, TOPIC_FOR["transport"])
    if extra:
        parts.append(extra)
        src += s2
    if not parts:
        return Turn(pick("unknown_data", lang, seed, city=city.name), quick("city", lang, days=3), _city_sources(city))
    return Turn(" ".join(parts), quick("city", lang, days=ctx.get("days") or 3), src)


def _weather(s, idx, city, ctx, ent, msg, lang, seed):
    rows = catalog.city_climate(s, city.id)
    if not rows:
        return Turn(pick("unknown_data", lang, seed, city=city.name), quick("city", lang, days=3), _city_sources(city))
    src = [SourceOut(source="Open-Meteo", url="https://open-meteo.com/")]
    month = ent.get("month") or (ctx.get("month") if re.search(r"\b(there|là-bas|la-bas|then|alors)\b", msg.lower()) else None)
    if month:
        r = next((x for x in rows if x.month == month), None)
        if r:
            return Turn(pick("weather_month", lang, seed, city=city.name, month=MONTH_NAMES[lang][month - 1], tmean=r.temp_mean_c, tmax=r.temp_max_c,
                             rain=r.precip_mm, days=r.rainy_days), quick("city", lang, days=3), src)
    warm, cold, wet = max(rows, key=lambda x: x.temp_mean_c), min(rows, key=lambda x: x.temp_mean_c), max(rows, key=lambda x: x.precip_mm)
    return Turn(pick("weather_year", lang, seed, city=city.name, warm=MONTH_NAMES[lang][warm.month - 1], twarm=warm.temp_mean_c,
                     cold=MONTH_NAMES[lang][cold.month - 1], tcold=cold.temp_mean_c, wet=MONTH_NAMES[lang][wet.month - 1],
                     months=_months(city.best_months, lang)), quick("city", lang, days=3), src)


def _currency(ctx) -> str:
    return "MAD"                              # l'assistant affiche tous les montants en dirhams


def _budget(s, idx, city, ctx, ent, msg, lang, seed):
    cur = _currency(ctx)
    rate = settings.eur_rates.get(cur, 1.0)
    text = pick("budget_city", lang, seed, city=city.name, low=round(city.budget_low * rate), med=round(city.budget_medium * rate),
                high=round(city.budget_high * rate), cur=cur)
    days = ctx.get("days")
    if ctx.get("budget_amount") and days:
        travelers = ctx.get("travelers") or 1
        total_med = city.budget_medium * days * travelers * rate
        per_day = ctx["budget_amount"] / rate / (days * travelers)
        verdict_key = "ok" if per_day >= city.budget_medium else "tight" if per_day >= city.budget_low * 0.9 else "short"
        text += " " + pick("budget_check", lang, seed, days=days, travelers=travelers, total=round(total_med), cur=cur,
                           budget=round(ctx["budget_amount"]), verdict=i18n.T["verdicts"][lang][verdict_key])
    return Turn(text, quick("city", lang, days=days or 3), _city_sources(city))


def _compare(s, idx, city, ctx, ent, msg, lang, seed):
    ids = [i for i in dict.fromkeys([ent.get("city_id"), ent.get("city2_id")]) if i]
    if len(ids) < 2 and ctx.get("city_id") and ctx["city_id"] not in ids:
        ids.append(ctx["city_id"])
    if len(ids) < 2:
        base = idx.get(ids[0]) if ids else None
        ctx["pending"], ctx["last_intent"] = "city2", "compare_cities"
        if base:
            ctx["city"], ctx["city_id"] = base.name, base.id
        return Turn(pick("ask_second_city", lang, seed, city=base.name if base else "?"), [c.name for c in list(idx.by_id.values())[:4]])
    a, b = idx.get(ids[0]), idx.get(ids[1])
    cur = _currency(ctx)
    rate = settings.eur_rates.get(cur, 1.0)
    pa = len(catalog.city_places(s, a.id))
    pb = len(catalog.city_places(s, b.id))
    cheaper = a if a.budget_medium < b.budget_medium else b
    diff = abs(a.budget_medium - b.budget_medium)
    extra = (f"{cheaper.name} est environ {round(diff * rate)} {cur}/jour moins cher (estimation)." if lang == "fr"
             else f"{cheaper.name} is roughly {round(diff * rate)} {cur}/day cheaper (estimate).") if diff >= 1 else ""
    ctx["city"], ctx["city_id"] = a.name, a.id
    text = pick("compare", lang, seed, a=a.name, b=b.name, ba=round(a.budget_medium * rate), bb=round(b.budget_medium * rate), cur=cur,
                ma=_months(a.best_months, lang), mb=_months(b.best_months, lang), pa=pa, pb=pb, extra=extra)
    return Turn(text, [f"{a.name}", f"{b.name}", quick("city", lang, days=3)[-1]], _city_sources(a) + _city_sources(b))


def _recommend(s, idx, city, ctx, ent, msg, lang, seed):
    cur = _currency(ctx)
    budget = ctx.get("budget_amount")
    days = ctx.get("days")
    res = reco.recommend(s, budget_total=budget, currency=cur, days=days, travelers=ctx.get("travelers") or 1, interests=ctx.get("interests") or [],
                         month=ctx.get("month"), style=ctx.get("style"), limit=4, lang=lang)
    items = "; ".join(f"{x.city.name} ({x.city.country})" + (f" — {', '.join(x.reasons[:2])}" if x.reasons else "") for x in res)
    sug = [f"{res[0].city.name}: " + ("que voir ?" if lang == "fr" else "what to see?")] if res else []
    return Turn(pick("recommend", lang, seed, items=items), sug + [("Planifie 3 jours à " if lang == "fr" else "Plan 3 days in ") + res[0].city.name] if res else [],
                sources=[SourceOut(source="Wikidata + Wikivoyage + Open-Meteo", url=None)])


def _budget_for_style(city: City, ctx, days: int, travelers: int, cur: str) -> float | None:
    """Budget total (dans la devise) : montant donné, sinon dérivé du style (économique / luxe), sinon None (= milieu de gamme)."""
    if ctx.get("budget_amount"):
        return float(ctx["budget_amount"])
    tier = city.budget_low * 1.05 if ctx.get("style") == "budget" else city.budget_high if ctx.get("style") == "luxury" else None
    return round(tier * days * travelers * settings.eur_rates.get(cur, 1.0)) if tier else None


def itinerary_reply(city: City, data: dict, notes: list[str], lang: str, cur: str, travelers: int, days: int, seed: int = 0) -> str:
    text = pick("itinerary_ready", lang, seed, days=days, city=city.name, budget=round(data["estimatedBudget"] or 0), cur=cur, travelers=travelers)
    extras = []
    for n in notes:
        if n == "assume_budget":
            extras.append(pick("assume_budget", lang, seed))
        elif n == "very_low":
            extras.append(pick("very_low_budget", lang, seed, city=city.name, low=round(city.budget_low * settings.eur_rates.get(cur, 1.0)), cur=cur))
        elif n.startswith("few_places"):
            extras.append(pick("few_places", lang, seed, n=n.split(":")[1], city=city.name))
        elif n == "long_trip":
            extras.append(pick("long_trip", lang, seed, days=days))
    return dh(" ".join([text] + [e for e in extras if e]))


def _create(s, idx, city, ctx, ent, msg, lang, seed):
    days = ctx.get("days")
    if not days:
        ctx["pending"], ctx["last_intent"] = "days", "create_itinerary"
        return Turn(pick("ask_days", lang, seed), ["2", "3", "5", "7"])
    if not 1 <= days <= 30:
        ctx["pending"], ctx["last_intent"] = "days", "create_itinerary"
        return Turn(("Je peux planifier de 1 à 30 jours. Combien de jours ?" if lang == "fr" else "I can plan 1 to 30 days. How many days?"), ["3", "7", "14"])
    cur = _currency(ctx)
    travelers = ctx.get("travelers") or 1
    start = None
    if ctx.get("start_date"):
        try:
            start = date.fromisoformat(ctx["start_date"])
        except ValueError:
            start = None
    interests = ctx.get("interests") or []
    pace = ctx.get("pace") or "balanced"
    budget = _budget_for_style(city, ctx, days, travelers, cur)
    data, notes = itin.generate(s, city, days=days, start_date=start, budget_total=budget, currency=cur, travelers=travelers,
                                interests=interests, pace=pace, lang=lang)
    reply = itinerary_reply(city, data, notes, lang, cur, travelers, days, seed)
    return Turn(reply, quick("after_itinerary", lang),
                sources=[SourceOut(source="OpenStreetMap", url="https://www.openstreetmap.org/"), SourceOut(source="Wikivoyage", url=city.source_url)],
                itinerary=data, replace=True)


def _modify(s, idx, city, ctx, ent, msg, lang, seed):
    current = ctx.get("itinerary")
    if not current:
        return Turn(pick("no_itinerary", lang, seed), quick("start", lang))
    cur = _currency(ctx)
    new, changes, ops = itin.modify(s, current, msg, currency=cur, travelers=ctx.get("travelers") or 1, interests=ctx.get("interests") or [], lang=lang)
    if not ops:
        text = ("Je n'ai pas compris la modification. Essayez : « rends le jour 2 plus tranquille », « remplace le musée », « rends-le moins cher », « ajoute un jour »."
                if lang == "fr" else
                "I didn't understand the change. Try: “make day 2 more relaxed”, “replace the museum”, “make it cheaper”, “add one day”.")
        return Turn(text, quick("after_itinerary", lang))
    if changes == ["unknown_city"]:
        return Turn(pick("unknown_data", lang, seed, city=current.get("destination", "?")), quick("start", lang))
    if not changes:
        text = ("Rien à changer : le programme est déjà au plus léger pour cette demande." if lang == "fr"
                else "Nothing to change: the plan is already as light as it can be for this request.")
        return Turn(text, quick("after_itinerary", lang))
    return Turn(pick("itinerary_modified", lang, seed, changes=" ".join(changes)), quick("after_itinerary", lang), itinerary=new, replace=True)
