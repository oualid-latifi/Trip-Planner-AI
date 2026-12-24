"""Étape 1 — COLLECTE. Télécharge les sources ouvertes et met les réponses brutes en cache (data/raw/).

Sources : Wikidata (identifiants, coordonnées, population), Wikivoyage (texte), Overpass/OpenStreetMap
(lieux, transports), Open-Meteo (climat). Chaque appel est mis en cache : relancer ne retélécharge rien.
Politesse : User-Agent explicite, pause entre requêtes, réessais avec attente croissante.
"""
from __future__ import annotations

import json
import re
import sys
import time
from datetime import date
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
UA = {"User-Agent": "TripPlannerAI-student-project/1.0 (educational; open data pipeline)"}
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def slugify(name: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def _cache(city: str, key: str) -> Path:
    p = RAW / slugify(city)
    p.mkdir(parents=True, exist_ok=True)
    return p / f"{key}.json"


def _get(client: httpx.Client, url: str, params: dict | None = None, tries: int = 4):
    for i in range(tries):
        try:
            r = client.get(url, params=params, timeout=60)
            if r.status_code == 200:
                return r.json()
            if r.status_code in (429, 502, 503, 504):
                time.sleep(5 * (i + 1))
                continue
            r.raise_for_status()
        except httpx.HTTPError:
            time.sleep(3 * (i + 1))
    return None


def wikidata(client, city: dict):
    f = _cache(city["name"], "wikidata")
    if f.exists():
        return json.loads(f.read_text("utf8"))
    data = _get(client, "https://www.wikidata.org/w/api.php", {
        "action": "wbgetentities", "sites": "enwikivoyage", "titles": city["wikivoyage"], "format": "json",
        "props": "claims|labels|aliases|sitelinks/urls", "languages": "en|fr|ar|es"})
    time.sleep(0.5)
    if data:
        f.write_text(json.dumps(data, ensure_ascii=False), "utf8")
    return data


def wikivoyage(client, city: dict):
    f = _cache(city["name"], "wikivoyage")
    if f.exists():
        return json.loads(f.read_text("utf8"))
    data = _get(client, "https://en.wikivoyage.org/w/api.php", {
        "action": "query", "prop": "extracts", "explaintext": 1, "exsectionformat": "wiki", "redirects": 1,
        "titles": city["wikivoyage"], "format": "json"})
    time.sleep(0.5)
    if data:
        f.write_text(json.dumps(data, ensure_ascii=False), "utf8")
    return data


def climate(client, lat: float, lon: float, city: dict):
    f = _cache(city["name"], "climate")
    if f.exists():
        return json.loads(f.read_text("utf8"))
    data = _get(client, "https://archive-api.open-meteo.com/v1/archive", {
        "latitude": lat, "longitude": lon, "start_date": "2022-01-01", "end_date": "2023-12-31",
        "daily": "temperature_2m_mean,temperature_2m_max,precipitation_sum", "timezone": "auto"})
    time.sleep(2)
    if data:
        f.write_text(json.dumps(data), "utf8")
    return data


def overpass(client, name: str, key: str, query: str):
    f = _cache(name, f"osm_{key}")
    if f.exists():
        return json.loads(f.read_text("utf8"))
    for i in range(4):
        url = OVERPASS[i % len(OVERPASS)]
        try:
            r = client.post(url, data={"data": query}, timeout=120)
            if r.status_code == 200:
                data = r.json()
                f.write_text(json.dumps(data, ensure_ascii=False), "utf8")
                time.sleep(2.5)
                return data
        except (httpx.HTTPError, json.JSONDecodeError):
            pass
        time.sleep(8 * (i + 1))
    return None


def osm_queries(lat: float, lon: float) -> dict[str, str]:
    a = f"(around:7000,{lat},{lon})"
    head = "[out:json][timeout:90];("
    return {
        "attractions": head + f'nwr{a}["name"]["wikidata"]["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium)$"];'
                       f'nwr{a}["name"]["wikidata"]["historic"~"^(castle|monument|ruins|fort|memorial|archaeological_site|city_gate|palace|city_walls|tower)$"];'
                       f'nwr{a}["name"]["wikidata"]["leisure"~"^(park|garden)$"];'
                       f'nwr{a}["name"]["amenity"="marketplace"];nwr{a}["name"]["natural"="beach"];'
                       ");out center tags 600;",
        "food": head + f'nwr{a}["name"]["amenity"~"^(restaurant|cafe)$"]["cuisine"];'
                       ");out center tags 120;",
        "hotels": head + f'nwr{a}["name"]["tourism"~"^(hotel|hostel|guest_house)$"]["website"];'
                         ");out center tags 60;",
        "transport": head + f'nwr(around:40000,{lat},{lon})["aeroway"="aerodrome"]["iata"];'
                            f'nwr(around:12000,{lat},{lon})["railway"="station"]["name"]["train"!="no"]["subway"!="yes"];'
                            f'nwr(around:12000,{lat},{lon})["amenity"="bus_station"]["name"];'
                            ");out center tags 60;",
    }


def collect_city(client: httpx.Client, city: dict) -> bool:
    print(f"[collect] {city['name']}", flush=True)
    wd = wikidata(client, city)
    ent = next(iter((wd or {}).get("entities", {}).values()), None)
    if not ent or "claims" not in ent or "P625" not in ent["claims"]:
        print(f"  ! Wikidata introuvable pour {city['name']}")
        return False
    c = ent["claims"]["P625"][0]["mainsnak"]["datavalue"]["value"]
    lat, lon = c["latitude"], c["longitude"]
    wikivoyage(client, city)
    climate(client, lat, lon, city)
    for key, q in osm_queries(lat, lon).items():
        if overpass(client, city["name"], key, q) is None:
            print(f"  ! Overpass '{key}' indisponible (relancez plus tard)")
    return True


def main(names: list[str] | None = None):
    cities = json.loads((Path(__file__).parent / "cities.json").read_text("utf8"))
    if names:
        cities = [c for c in cities if c["name"].lower() in {n.lower() for n in names}]
    with httpx.Client(headers=UA, follow_redirects=True) as client:
        ok = sum(collect_city(client, c) for c in cities)
    print(f"[collect] {ok}/{len(cities)} villes collectées ({date.today()})")


if __name__ == "__main__":
    main(sys.argv[1:] or None)
