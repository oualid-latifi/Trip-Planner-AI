"""Classification d'intentions : plongement de la phrase + régression logistique (scikit-learn)."""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression

from ..config import ROOT
from .embeddings import NgramEmbedder, get_embedder, normalize

INTENTS = ["greeting", "recommend_destination", "city_info", "culture", "food", "attractions", "transport", "weather", "budget",
           "create_itinerary", "modify_itinerary", "compare_cities", "help", "out_of_scope"]
MODEL_PATH = ROOT / "data" / "models" / "intent.joblib"
HYBRID_OVERRIDE: bool | None = None   # fixé à l'entraînement (validation croisée) puis relu depuis le modèle

_FR_MARKERS = {"le", "la", "les", "un", "une", "des", "du", "de", "et", "ou", "je", "tu", "vous", "mon", "ma", "mes", "que", "quel", "quelle",
               "quels", "quelles", "comment", "combien", "où", "pour", "avec", "est", "sont", "faut", "peux", "veux", "voyage", "jours",
               "jour", "à", "au", "aux", "en", "dans", "sur", "pas", "plus", "moins", "salut", "bonjour", "bonsoir", "coucou", "merci",
               "ville", "budget", "visiter", "voir", "faire", "manger", "météo", "climat", "aide", "rends", "ajoute", "remplace",
               "planifie", "propose", "parle", "donne", "montre", "mon", "se", "ça", "c'est", "il", "elle", "y", "a-t-il", "fait"}


def detect_language(text: str) -> str:
    if re.search(r"[\u0600-\u06FF]", text):
        return "ar"
    words = re.findall(r"[\wàâçéèêëîïôûùüÿœ']+", text.lower())
    score = sum(1 for w in words if w in _FR_MARKERS) + sum(1 for c in text if c in "àâçéèêëîïôûùüœ")
    return "fr" if score >= 1 and score >= len(words) * 0.2 else "en"


def prep(text: str) -> str:
    """Texte vu par le classifieur : villes, montants, mois et nombres remplacés par des jetons."""
    from .entities import mask
    from .gazetteer import static_index
    return mask(text, static_index())


def features(texts: list[str], hybrid: bool | None = None) -> np.ndarray:
    """Plongement de la phrase masquée. En mode « hybride » (défaut quand sentence-transformers est actif), on concatène
    les n-grammes de caractères (robustes aux fautes) au vecteur sémantique."""
    emb = get_embedder()
    X = emb.encode(texts)
    if hybrid is None:
        hybrid = HYBRID_OVERRIDE if HYBRID_OVERRIDE is not None else emb.name != NgramEmbedder.name
    if hybrid:
        X = np.hstack([X, 0.8 * NgramEmbedder().encode(texts)])
    return X


def _xy(rows):
    texts = [prep(r["text"]) for r in rows]
    return texts, [r["intent"] for r in rows]


def train(rows: list[dict] | None = None, C: float = 20.0):
    rows = rows or json.loads((ROOT / "training" / "intents_train.json").read_text("utf8"))
    emb = get_embedder()
    texts, y = _xy(rows)
    clf = LogisticRegression(C=C, max_iter=3000)
    clf.fit(features(texts), y)
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"clf": clf, "embedder": emb.name, "dim": emb.dim, "hybrid": HYBRID_OVERRIDE}, MODEL_PATH)
    load_model.cache_clear()
    return clf


@lru_cache(maxsize=1)
def load_model():
    emb = get_embedder()
    if MODEL_PATH.exists():
        blob = joblib.load(MODEL_PATH)
        if blob["embedder"] == emb.name:
            global HYBRID_OVERRIDE
            HYBRID_OVERRIDE = blob.get("hybrid")
            return blob["clf"]
    return train()           # modèle absent ou entraîné avec un autre moteur d'embeddings : on réentraîne


def classify(text: str) -> tuple[str, float, dict[str, float]]:
    clf = load_model()
    proba = clf.predict_proba(features([prep(text)]))[0]
    order = np.argsort(proba)[::-1]
    top = clf.classes_[order[0]]
    return str(top), float(proba[order[0]]), {str(clf.classes_[i]): round(float(proba[i]), 3) for i in order[:3]}
