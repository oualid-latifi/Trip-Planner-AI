"""Index de villes pour l'entraînement/l'inférence : base de données si chargée, sinon data_pipeline/cities.json."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import lru_cache

from ..config import ROOT
from ..services.catalog import CityIndex


@dataclass
class _C:
    id: int
    name: str
    slug: str
    aliases: list = field(default_factory=list)


@lru_cache(maxsize=1)
def static_index() -> CityIndex:
    rows = json.loads((ROOT / "data_pipeline" / "cities.json").read_text("utf8"))
    from data_pipeline.collect import slugify
    return CityIndex([_C(i + 1, r["name"], slugify(r["name"]), r.get("aliases", [])) for i, r in enumerate(rows)])
