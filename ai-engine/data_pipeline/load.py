"""Étape 5 — CHARGEMENT. data/dataset.json -> base de données (+ calcul des embeddings des chunks).

Usage : python -m data_pipeline.load [--reset]
Recharger est idempotent : les villes présentes dans le jeu de données sont remplacées.
"""
from __future__ import annotations

import json
import sys

from app.db import City, Climate, Culture, KnowledgeChunk, Place, Transport, init_db, session
from app.nlu.embeddings import get_embedder
from .build import OUT

PROV = ("source", "source_url", "updated_at", "is_estimate")


def prov(d: dict) -> dict:
    return {k: d.get(k) for k in PROV} | {"is_estimate": bool(d.get("is_estimate", False))}


def load_dataset(reset: bool = False, db_url: str | None = None, path=OUT) -> int:
    engine = init_db(db_url)
    data = json.loads(path.read_text("utf8"))["cities"]
    emb = get_embedder()
    with session() as s:
        if reset:
            for m in (KnowledgeChunk, Climate, Transport, Culture, Place, City):
                s.query(m).delete()
        for c in data:
            old = s.query(City).filter_by(slug=c["slug"]).one_or_none()
            if old:
                for m in (KnowledgeChunk, Climate, Transport, Culture, Place):
                    s.query(m).filter_by(city_id=old.id).delete()
                s.delete(old)
                s.flush()
            city = City(**{k: c[k] for k in ("slug", "name", "aliases", "country", "country_code", "wikidata_id",
                                             "latitude", "longitude", "population", "description", "languages",
                                             "currency", "timezone", "best_months", "budget_low", "budget_medium",
                                             "budget_high", "tags")}, **prov(c))
            s.add(city)
            s.flush()
            s.add_all(Place(city_id=city.id, **{k: v for k, v in p.items() if k not in PROV}, **prov(p)) for p in c["places"])
            s.add_all(Culture(city_id=city.id, kind=x["kind"], text=x["text"], language=x["language"], **prov(x)) for x in c["culture"])
            s.add_all(Transport(city_id=city.id, mode=t["mode"], name=t["name"], latitude=t["latitude"],
                                longitude=t["longitude"], details=t["details"], **prov(t)) for t in c["transport"])
            s.add_all(Climate(city_id=city.id, month=r["month"], temp_mean_c=r["temp_mean_c"], temp_max_c=r["temp_max_c"],
                              precip_mm=r["precip_mm"], rainy_days=r["rainy_days"], **prov(r)) for r in c["climate"])
            vecs = emb.encode([k["text"] for k in c["chunks"]]) if c["chunks"] else []
            s.add_all(KnowledgeChunk(city_id=city.id, topic=k["topic"], text=k["text"], embedding=v,
                                     embedding_model=emb.name, **prov(k)) for k, v in zip(c["chunks"], vecs))
            print(f"[load] {city.name}: {len(c['places'])} lieux, {len(c['chunks'])} chunks")
        s.commit()
    return len(data)


if __name__ == "__main__":
    n = load_dataset(reset="--reset" in sys.argv)
    print(f"[load] {n} villes chargées")
