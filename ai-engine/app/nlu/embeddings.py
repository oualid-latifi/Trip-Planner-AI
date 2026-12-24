"""Plongements de texte. Deux moteurs interchangeables :

* ``st``    : sentence-transformers multilingue (par défaut en Docker, meilleure qualité) ;
* ``ngram`` : repli sans dépendance lourde (n-grammes de caractères hachés + mots), tolérant aux fautes.
Le moteur utilisé est enregistré avec chaque vecteur (embedding_model) ; changer de moteur impose de recharger.
"""
from __future__ import annotations

import logging
import unicodedata
from functools import lru_cache

import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer

from ..config import settings

log = logging.getLogger("engine.embeddings")


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in t if not unicodedata.combining(c))


class NgramEmbedder:
    name = "ngram-hash-1024"
    dim = 1024

    def __init__(self):
        self._char = HashingVectorizer(n_features=768, analyzer="char_wb", ngram_range=(2, 4), alternate_sign=False,
                                       norm=None, preprocessor=normalize)
        self._word = HashingVectorizer(n_features=256, analyzer="word", ngram_range=(1, 2), alternate_sign=False,
                                       norm=None, preprocessor=normalize, token_pattern=r"(?u)\b\w+\b")

    def encode(self, texts: list[str]) -> np.ndarray:
        from scipy.sparse import hstack
        m = hstack([self._char.transform(texts) * 1.0, self._word.transform(texts) * 2.0]).tocsr()
        m.data = np.log1p(m.data)
        out = m.toarray().astype(np.float32)
        norms = np.linalg.norm(out, axis=1, keepdims=True)
        norms[norms == 0] = 1
        return out / norms


class SentenceTransformerEmbedder:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer
        self._model = SentenceTransformer(model_name)
        self.name = model_name
        self.dim = int(self._model.get_sentence_embedding_dimension())

    def encode(self, texts: list[str]) -> np.ndarray:
        return np.asarray(self._model.encode(texts, normalize_embeddings=True, show_progress_bar=False), dtype=np.float32)


@lru_cache(maxsize=1)
def get_embedder():
    backend = settings.embedding_backend
    if backend in ("auto", "st"):
        try:
            emb = SentenceTransformerEmbedder(settings.st_model)
            log.info("Embeddings : %s", emb.name)
            return emb
        except Exception as exc:  # paquet absent, modèle non téléchargeable...
            if backend == "st":
                raise
            log.warning("sentence-transformers indisponible (%s) : repli n-grammes", type(exc).__name__)
    return NgramEmbedder()
