"""Ajouter une ville en UNE commande :  python -m data_pipeline.add_city "Granada" "Spain" ES [--wikivoyage Granada]

Ajoute la ville à cities.json, collecte les sources, reconstruit le jeu de données et recharge la base.
Le code pays doit exister dans reference.COUNTRIES (devise, langues, budget indicatif).
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from . import build, collect
from .load import load_dataset
from .reference import COUNTRIES


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("country")
    ap.add_argument("cc", help="code pays ISO-2 (ex. ES)")
    ap.add_argument("--wikivoyage", help="titre exact de la page Wikivoyage si différent du nom")
    a = ap.parse_args()
    if a.cc.upper() not in COUNTRIES:
        raise SystemExit(f"Pays {a.cc} absent de data_pipeline/reference.py : ajoutez-le (devise, langues, budget).")
    f = Path(__file__).parent / "cities.json"
    cities = json.loads(f.read_text("utf8"))
    if not any(c["name"].lower() == a.name.lower() for c in cities):
        cities.append({"name": a.name, "country": a.country, "cc": a.cc.upper(), "wikivoyage": a.wikivoyage or a.name,
                       "aliases": [], "tags": []})
        f.write_text(json.dumps(cities, ensure_ascii=False, indent=1), "utf8")
    collect.main([a.name])
    build.main()
    load_dataset()


if __name__ == "__main__":
    main()
