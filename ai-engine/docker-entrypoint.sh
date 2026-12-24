#!/bin/sh
# Premier démarrage : charge le jeu de données dans PostgreSQL (+ embeddings) et entraîne le classifieur d'intentions.
set -e
python - <<'PY'
from app.db import City, init_db, session
init_db()
with session() as s:
    empty = s.query(City).count() == 0
if empty:
    from data_pipeline.load import load_dataset
    print("[entrypoint] base vide : chargement du jeu de données,", load_dataset(), "villes")
PY
[ -f data/models/intent.joblib ] || python -m training.evaluate   # entraîne puis écrit data/intent_report.md
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
