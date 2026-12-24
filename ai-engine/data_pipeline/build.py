"""Étapes 2-4 — NETTOYAGE, DÉDOUBLONNAGE, VALIDATION. Transforme data/raw/ en data/dataset.json + rapport qualité.

Règle d'or : on n'invente rien. Une valeur absente reste ``None`` ; une valeur déduite par règle
(durée de visite, niveau de prix, budget journalier, meilleurs mois) est marquée is_estimate=True.
"""
from __future__ import annotations

import json
import math
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from .collect import RAW, ROOT, slugify
from .reference import CATEGORY_DEFAULTS, COUNTRIES, PHRASES
from app.nlu.embeddings import normalize

TODAY = date.today().isoformat()
OUT = ROOT / "data" / "dataset.json"
REPORT = ROOT / "data" / "quality_report.md"

SECTION_TOPIC = {
    "understand": "overview", "history": "overview", "orientation": "overview", "districts": "overview",
    "get in": "transport", "get around": "transport", "see": "attractions", "do": "activities",
    "buy": "shopping", "eat": "food", "drink": "food", "stay safe": "safety", "stay healthy": "safety",
    "respect": "culture", "cope": "practical", "connect": "practical", "climate": "weather",
    "talk": "culture", "sleep": "accommodation", "go next": "practical",
}
CULTURE_KEYWORDS = [
    ("dress", r"\b(dress|clothes|clothing|shorts|modest|scarf|cover)"),
    ("religion_holidays", r"\b(ramadan|eid|friday prayer|mosque|holiday|holidays|muslim|church|shabbat|call to prayer)"),
    ("festivals", r"\b(festival|carnival|celebration|fête|fete|moussem)"),
    ("etiquette", r"\b(tip|tipping|bargain|haggl|polite|greet|etiquette|photograph|left hand|shoes|queue)"),
    ("customs", r"\b(custom|tradition|culture|local|people|family|hospitality|respect)"),
]
POPULARITY_TAGS = ["wikidata", "wikipedia", "website", "opening_hours", "description", "image", "wheelchair",
                   "name:en", "name:fr", "phone", "cuisine", "stars", "fee"]
LIMITS = {"attraction": 45, "restaurant": 30, "cafe": 12, "hotel": 15}


def haversine(a_lat, a_lon, b_lat, b_lon) -> float:
    r = 6371.0
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lon - a_lon)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def load(city: str, key: str):
    f = RAW / slugify(city) / f"{key}.json"
    return json.loads(f.read_text("utf8")) if f.exists() else None


# ------------------------------------------------------------------ Wikidata / Wikivoyage

def parse_wikidata(raw) -> dict:
    ent = next(iter(raw["entities"].values()))
    claims = ent["claims"]
    coord = claims["P625"][0]["mainsnak"]["datavalue"]["value"]
    pop = None
    if "P1082" in claims:
        best = None
        for cl in claims["P1082"]:
            try:
                amount = int(float(cl["mainsnak"]["datavalue"]["value"]["amount"]))
                when = cl.get("qualifiers", {}).get("P585", [{}])[0].get("datavalue", {}).get("value", {}).get("time", "")
            except (KeyError, ValueError):
                continue
            if best is None or when > best[0]:
                best = (when, amount)
        pop = best[1] if best else None
    aliases = set()
    for lang in ("en", "fr", "ar", "es"):
        if lang in ent.get("labels", {}):
            aliases.add(ent["labels"][lang]["value"])
        for a in ent.get("aliases", {}).get(lang, []):
            aliases.add(a["value"])
    return {"qid": ent["id"], "lat": coord["latitude"], "lon": coord["longitude"], "population": pop,
            "aliases": sorted(aliases),
            "url": ent.get("sitelinks", {}).get("enwikivoyage", {}).get("url")}


def parse_sections(raw) -> tuple[str, dict[str, str], str]:
    page = next(iter(raw["query"]["pages"].values()))
    text = page.get("extract", "") or ""
    url = f"https://en.wikivoyage.org/wiki/{page.get('title', '').replace(' ', '_')}"
    parts = re.split(r"^==\s*([^=].*?)\s*==\s*$", text, flags=re.M)
    intro = parts[0].strip()
    sections: dict[str, str] = {}
    for i in range(1, len(parts) - 1, 2):
        title = parts[i].strip().lower()
        body = re.sub(r"^=+\s*(.*?)\s*=+\s*$", r"\1.", parts[i + 1], flags=re.M).strip()
        sections[title] = (sections.get(title, "") + "\n" + body).strip()
    return intro, sections, url


def paragraphs(text: str) -> list[str]:
    out = []
    for p in re.split(r"\n\s*\n|\n(?=[A-Z][^\n]{0,60}\.\s)", text):
        p = re.sub(r"\s+", " ", p).strip()
        if len(p) >= 50:
            out.append(p)
    return out


def chunk(text: str, size: int = 650) -> list[str]:
    chunks, cur = [], ""
    for p in paragraphs(text):
        if len(p) > size * 1.6:  # très long paragraphe : découpe par phrases
            sentences = re.split(r"(?<=[.!?])\s+", p)
        else:
            sentences = [p]
        for s in sentences:
            if len(cur) + len(s) > size and cur:
                chunks.append(cur.strip())
                cur = ""
            cur += " " + s
    if cur.strip():
        chunks.append(cur.strip())
    return chunks


# ------------------------------------------------------------------ climat

def parse_climate(raw):
    d = raw["daily"]
    buckets = defaultdict(lambda: {"tm": [], "tx": [], "p": [], "rain": 0, "days": 0})
    for t, tm, tx, p in zip(d["time"], d["temperature_2m_mean"], d["temperature_2m_max"], d["precipitation_sum"]):
        b = buckets[int(t[5:7])]
        if tm is not None:
            b["tm"].append(tm)
        if tx is not None:
            b["tx"].append(tx)
        if p is not None:
            b["p"].append(p)
            b["rain"] += p >= 1.0
        b["days"] += 1
    rows = []
    for m in range(1, 13):
        b = buckets[m]
        if not b["tm"]:
            continue
        years = max(1, round(b["days"] / 30.5 / 1))  # nb de mois cumulés (2 ans -> 2)
        years = max(1, round(b["days"] / ((365 / 12))))
        rows.append({"month": m, "temp_mean_c": round(sum(b["tm"]) / len(b["tm"]), 1),
                     "temp_max_c": round(sum(b["tx"]) / len(b["tx"]), 1),
                     "precip_mm": round(sum(b["p"]) / years, 1), "rainy_days": round(b["rain"] / years, 1)})
    return rows


def best_months(rows) -> list[int]:
    scored = []
    for r in rows:
        score = -abs(r["temp_mean_c"] - 22) - r["rainy_days"] * 0.8 - max(0, r["temp_max_c"] - 32) * 2
        scored.append((score, r["month"]))
    scored.sort(reverse=True)
    return sorted(m for _, m in scored[:4])


# ------------------------------------------------------------------ lieux OSM

def place_category(tags: dict) -> str | None:
    t = tags.get("tourism")
    if t in ("museum", "gallery", "viewpoint", "zoo", "theme_park", "aquarium", "attraction"):
        return {"theme_park": "theme_park"}.get(t, t)
    if "historic" in tags:
        return "historic"
    if tags.get("leisure") == "park":
        return "park"
    if tags.get("leisure") == "garden":
        return "garden"
    if tags.get("amenity") == "marketplace":
        return "market"
    if tags.get("natural") == "beach":
        return "beach"
    if tags.get("amenity") in ("restaurant", "cafe"):
        return tags["amenity"]
    if t in ("hotel", "hostel", "guest_house"):
        return "hotel"
    return None


def popularity(tags: dict) -> float:
    return round(sum(1 for k in POPULARITY_TAGS if k in tags) / len(POPULARITY_TAGS), 3)


def build_places(city, lat, lon, stats):
    cands, seen_ids = [], set()
    for key in ("attractions", "food", "hotels"):
        raw = load(city["name"], f"osm_{key}")
        if not raw:
            stats["missing_sources"].append(f"osm_{key}")
            continue
        for el in raw.get("elements", []):
            tags = el.get("tags", {})
            cat = place_category(tags)
            name = (tags.get("name:en") or tags.get("name") or "").strip()
            plat = el.get("lat") or el.get("center", {}).get("lat")
            plon = el.get("lon") or el.get("center", {}).get("lon")
            oid = f"{el['type'][0]}{el['id']}"
            if not cat or not name or plat is None:
                stats["invalid_places"] += 1
                continue
            if oid in seen_ids:
                stats["duplicates"] += 1
                continue
            seen_ids.add(oid)
            if haversine(lat, lon, plat, plon) > 45:      # validation : lieu trop loin de la ville
                stats["invalid_places"] += 1
                continue
            cands.append((cat, name, plat, plon, oid, tags))
    # dédoublonnage nom + proximité (une même fontaine = plusieurs objets OSM)
    cands.sort(key=lambda c: -popularity(c[5]))
    kept: list = []
    for c in cands:
        n = normalize(c[1])
        if any(normalize(k[1]) == n and haversine(c[2], c[3], k[2], k[3]) < 0.4 for k in kept):
            stats["duplicates"] += 1
            continue
        kept.append(c)
    group = {"restaurant": "restaurant", "cafe": "cafe", "hotel": "hotel"}
    counts, places = Counter(), []
    for cat, name, plat, plon, oid, tags in kept:
        g = group.get(cat, "attraction")
        if counts[g] >= LIMITS[g]:
            continue
        counts[g] += 1
        minutes, price, indoor, app = CATEGORY_DEFAULTS[cat]
        price_est = True
        if tags.get("fee") == "no":
            price, price_est = 0, False
        desc = tags.get("description:en") or tags.get("description:fr") or tags.get("description")
        if not desc:
            extra = f" ({tags['cuisine'].replace(';', ', ').replace('_', ' ')})" if "cuisine" in tags else ""
            desc = f"{cat.replace('_', ' ').capitalize()}{extra} à {city['name']}."
        if tags.get("indoor") in ("yes", "no"):
            indoor = tags["indoor"] == "yes"
        places.append({
            "osm_id": oid, "name": name, "category": cat, "app_category": app, "latitude": round(plat, 6),
            "longitude": round(plon, 6), "description": desc[:400], "opening_hours": tags.get("opening_hours"),
            "price_level": price, "visit_minutes": minutes or None, "indoor": indoor, "popularity": popularity(tags),
            "tags": sorted({c.strip() for x in [tags.get("cuisine"), tags.get("tourism"), tags.get("historic")] if x for c in x.split(";") if c.strip()})[:5],
            "visit_minutes_estimate": True, "price_estimate": price_est, "source": "OpenStreetMap",
            "source_url": f"https://www.openstreetmap.org/{'node' if oid[0]=='n' else 'way' if oid[0]=='w' else 'relation'}/{oid[1:]}",
            "updated_at": TODAY, "is_estimate": False})
    return places


def build_transport(city, lat, lon):
    rows, raw = [], load(city["name"], "osm_transport")
    for el in (raw or {}).get("elements", []):
        tags = el.get("tags", {})
        plat = el.get("lat") or el.get("center", {}).get("lat")
        plon = el.get("lon") or el.get("center", {}).get("lon")
        if plat is None or not tags.get("name"):
            continue
        mode = ("airport" if "aeroway" in tags else "train_station" if tags.get("railway") == "station"
                else "bus_station")
        det = f"Code IATA {tags['iata']}" if "iata" in tags else None
        d = haversine(lat, lon, plat, plon)
        det = (det + ", " if det else "") + f"à environ {d:.0f} km du centre"
        rows.append({"mode": mode, "name": tags.get("name:en") or tags["name"], "latitude": round(plat, 6),
                     "longitude": round(plon, 6), "details": det, "dist": d, "source": "OpenStreetMap",
                     "source_url": "https://www.openstreetmap.org/", "updated_at": TODAY, "is_estimate": False})
    out, seen = [], set()
    for mode in ("airport", "train_station", "bus_station"):
        for r in sorted((r for r in rows if r["mode"] == mode), key=lambda r: r["dist"]):
            if normalize(r["name"]) in seen:
                continue
            seen.add(normalize(r["name"]))
            out.append({k: v for k, v in r.items() if k != "dist"})
            if sum(1 for o in out if o["mode"] == mode) >= (3 if mode == "airport" else 4):
                break
    return out


# ------------------------------------------------------------------ ville

def build_city(city: dict, report: dict) -> dict | None:
    name = city["name"]
    stats = {"missing_sources": [], "duplicates": 0, "invalid_places": 0, "missing_fields": []}
    wd_raw, wv_raw, cl_raw = load(name, "wikidata"), load(name, "wikivoyage"), load(name, "climate")
    if not wd_raw:
        report[name] = {**stats, "error": "wikidata absent"}
        return None
    wd = parse_wikidata(wd_raw)
    lat, lon = wd["lat"], wd["lon"]
    cur, langs, (b1, b2, b3) = COUNTRIES[city["cc"]]
    intro, sections, wv_url = parse_sections(wv_raw) if wv_raw else ("", {}, None)
    if not wv_raw:
        stats["missing_sources"].append("wikivoyage")
    climate_rows = parse_climate(cl_raw) if cl_raw else []
    if not cl_raw:
        stats["missing_sources"].append("climate")
    tz = (cl_raw or {}).get("timezone")

    description = " ".join(paragraphs(intro)[:2])[:700] or None
    aliases = sorted({a for a in city.get("aliases", []) + wd["aliases"] if normalize(a) != normalize(name)})
    places = build_places(city, lat, lon, stats)
    transport = build_transport(city, lat, lon)

    # Culture : on classe les paragraphes des sections concernées par mots-clés
    culture, seen = [], set()
    for sec in ("respect", "understand", "talk", "eat", "stay safe", "do", "cope"):
        for p in paragraphs(sections.get(sec, "")):
            kinds = []
            if sec == "stay safe":
                kinds = ["safety"]
            elif sec == "eat":
                kinds = ["food"]
            elif sec == "respect":
                kinds = [k for k, rx in CULTURE_KEYWORDS if re.search(rx, p, re.I)][:1] or ["customs"]
            else:
                kinds = [k for k, rx in CULTURE_KEYWORDS if k in ("festivals", "religion_holidays") and re.search(rx, p, re.I)][:1]
            for k in kinds:
                key = (k, p[:60])
                if key not in seen and sum(1 for c in culture if c["kind"] == k) < 6:
                    seen.add(key)
                    culture.append({"kind": k, "text": p[:900], "language": "en", "source": "Wikivoyage",
                                    "source_url": wv_url, "updated_at": TODAY, "is_estimate": False})
    for lang in langs:
        if lang in PHRASES:
            culture.append({"kind": "phrases", "language": "fr", "source": "manual", "source_url": None,
                            "updated_at": TODAY, "is_estimate": False,
                            "text": f"Phrases utiles ({lang}) : " + " ; ".join(f"{fr} → {loc}" for fr, loc in PHRASES[lang])})

    # Chunks de connaissance (recherche sémantique)
    chunks = []
    for sec, topic in SECTION_TOPIC.items():
        for c in chunk(sections.get(sec, ""))[:6]:
            chunks.append({"topic": topic, "text": c, "source": "Wikivoyage", "source_url": wv_url,
                           "updated_at": TODAY, "is_estimate": False})
    for c in chunk(intro)[:2]:
        chunks.append({"topic": "overview", "text": c, "source": "Wikivoyage", "source_url": wv_url,
                       "updated_at": TODAY, "is_estimate": False})
    for p in sorted(places, key=lambda p: -p["popularity"])[:25]:
        if p["category"] in ("restaurant", "cafe", "hotel"):
            continue
        hours = f" Horaires (OSM) : {p['opening_hours']}." if p["opening_hours"] else " Horaires inconnus."
        chunks.append({"topic": "attractions", "text": f"{p['name']} — {p['description']}{hours}",
                       "source": "OpenStreetMap", "source_url": p["source_url"], "updated_at": TODAY, "is_estimate": False})
    if climate_rows:
        warm = max(climate_rows, key=lambda r: r["temp_mean_c"])
        cold = min(climate_rows, key=lambda r: r["temp_mean_c"])
        wet = max(climate_rows, key=lambda r: r["precip_mm"])
        chunks.append({"topic": "weather", "source": "Open-Meteo", "source_url": "https://open-meteo.com/",
                       "updated_at": TODAY, "is_estimate": False,
                       "text": f"Climat de {name} (moyennes 2022-2023) : mois le plus chaud {warm['month']} ({warm['temp_mean_c']} °C en moyenne), "
                               f"mois le plus frais {cold['month']} ({cold['temp_mean_c']} °C), mois le plus pluvieux {wet['month']} "
                               f"({wet['precip_mm']} mm). Mois conseillés (estimation) : {best_months(climate_rows)}."})
    for c in culture:
        chunks.append({"topic": "safety" if c["kind"] == "safety" else "food" if c["kind"] == "food" else "culture",
                       "text": c["text"], "source": c["source"], "source_url": c["source_url"],
                       "updated_at": TODAY, "is_estimate": False})

    result = {
        "slug": slugify(name), "name": name, "aliases": aliases, "country": city["country"], "country_code": city["cc"],
        "wikidata_id": wd["qid"], "latitude": round(lat, 5), "longitude": round(lon, 5), "population": wd["population"],
        "description": description, "languages": langs, "currency": cur, "timezone": tz,
        "best_months": best_months(climate_rows) if climate_rows else [], "budget_low": b1, "budget_medium": b2,
        "budget_high": b3, "tags": city.get("tags", []), "source": "Wikidata + Wikivoyage + Open-Meteo",
        "source_url": wv_url or wd["url"], "updated_at": TODAY,
        "is_estimate": True,   # budgets et meilleurs mois sont des estimations
        "places": places, "culture": culture, "transport": transport, "climate": [
            {**r, "source": "Open-Meteo", "source_url": "https://open-meteo.com/", "updated_at": TODAY, "is_estimate": False}
            for r in climate_rows], "chunks": chunks}
    for f in ("description", "timezone", "population", "wikidata_id"):
        if not result[f]:
            stats["missing_fields"].append(f)
    for label, rows in (("places", places), ("culture", culture), ("transport", transport), ("climate", climate_rows),
                        ("chunks", chunks)):
        if not rows:
            stats["missing_fields"].append(f"{label} (vide)")
    for cat_group, lo in (("attraction", 5), ("restaurant", 3)):
        n = sum(1 for p in places if (p["category"] == "restaurant") == (cat_group == "restaurant")
                and p["category"] not in ("cafe", "hotel"))
        if n < lo:
            stats["missing_fields"].append(f"peu de {cat_group}s ({n})")
    report[name] = {**stats, "n_places": len(places), "n_culture": len(culture), "n_chunks": len(chunks),
                    "n_transport": len(transport)}
    return result


def validate(c: dict) -> list[str]:
    errs = []
    if not (-90 <= c["latitude"] <= 90 and -180 <= c["longitude"] <= 180):
        errs.append("coordonnées invalides")
    if len({p["osm_id"] for p in c["places"]}) != len(c["places"]):
        errs.append("lieux dupliqués")
    if len(c["chunks"]) < 5:
        errs.append("moins de 5 chunks de connaissance")
    return errs


def main():
    cities = json.loads((Path(__file__).parent / "cities.json").read_text("utf8"))
    report, data = {}, []
    for city in cities:
        c = build_city(city, report)
        if not c:
            continue
        errs = validate(c)
        if errs:
            report[city["name"]]["validation_errors"] = errs
            print(f"  ! {city['name']} rejetée : {errs}")
            continue
        data.append(c)
    OUT.write_text(json.dumps({"generated": TODAY, "cities": data}, ensure_ascii=False, indent=1), "utf8")
    write_report(report, data)
    print(f"[build] {len(data)} villes -> {OUT}")


def write_report(report: dict, data: list):
    lines = [f"# Rapport de qualité des données ({TODAY})", "",
             f"Villes valides : **{len(data)}**. Lieux : {sum(len(c['places']) for c in data)}, "
             f"chunks : {sum(len(c['chunks']) for c in data)}, lignes culture : {sum(len(c['culture']) for c in data)}.", "",
             "Valeurs **estimées** (is_estimate=true) : budgets journaliers, meilleurs mois, durées de visite et niveaux de prix par défaut.", "",
             "| Ville | Lieux | Culture | Chunks | Transport | Doublons retirés | Lieux invalides | Champs manquants / alertes |",
             "|---|---|---|---|---|---|---|---|"]
    total_dup = 0
    for name, r in report.items():
        total_dup += r.get("duplicates", 0)
        miss = ", ".join(r.get("missing_fields", []) + r.get("missing_sources", []) + r.get("validation_errors", [])
                         + ([r["error"]] if "error" in r else [])) or "—"
        lines.append(f"| {name} | {r.get('n_places', 0)} | {r.get('n_culture', 0)} | {r.get('n_chunks', 0)} | "
                     f"{r.get('n_transport', 0)} | {r.get('duplicates', 0)} | {r.get('invalid_places', 0)} | {miss} |")
    lines += ["", f"Total doublons retirés : **{total_dup}**."]
    n = sum(len(c["places"]) for c in data) or 1
    unk = sum(1 for c in data for p in c["places"] if not p["opening_hours"])
    lines.append(f"Lieux sans horaires d'ouverture (inconnus, jamais inventés) : {unk}/{n} ({100*unk//n} %).")
    REPORT.write_text("\n".join(lines), "utf8")


if __name__ == "__main__":
    main()
