"""Recherche sémantique dans knowledge_chunks (pgvector sur PostgreSQL, numpy ailleurs), filtrée par ville et thème."""
from __future__ import annotations

import logging
from dataclasses import dataclass

import numpy as np
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db import KnowledgeChunk
from ..nlu.embeddings import get_embedder

log = logging.getLogger("engine.retrieval")


@dataclass
class Hit:
    text: str
    topic: str
    score: float
    source: str | None
    url: str | None


def ensure_embeddings(s: Session) -> int:
    """Recalcule les vecteurs enregistrés avec un autre moteur d'embeddings (ex. n-grammes -> sentence-transformers)."""
    emb = get_embedder()
    stale = s.query(KnowledgeChunk).filter((KnowledgeChunk.embedding_model != emb.name) | (KnowledgeChunk.embedding.is_(None))).all()
    for i in range(0, len(stale), 64):
        batch = stale[i:i + 64]
        for c, v in zip(batch, emb.encode([c.text for c in batch])):
            c.embedding, c.embedding_model = v, emb.name
    if stale:
        s.commit()
        log.info("%d vecteurs recalculés avec %s", len(stale), emb.name)
    return len(stale)


def search(s: Session, query: str, *, city_id: int | None = None, topics: list[str] | None = None, k: int = 3) -> list[Hit]:
    emb = get_embedder()
    qv = emb.encode([query])[0]
    q = s.query(KnowledgeChunk)
    if city_id:
        q = q.filter(KnowledgeChunk.city_id == city_id)
    if topics:
        q = q.filter(KnowledgeChunk.topic.in_(topics))
    if s.bind.dialect.name == "postgresql":
        rows = (q.filter(KnowledgeChunk.embedding_model == emb.name)
                .order_by(KnowledgeChunk.embedding.cosine_distance(qv.tolist())).limit(k).all())
        return [Hit(c.text, c.topic, float(np.dot(qv, c.embedding)), c.source, c.source_url) for c in rows]
    chunks = [c for c in q.all() if c.embedding is not None and c.embedding_model == emb.name]
    if not chunks:
        return []
    mat = np.vstack([c.embedding for c in chunks])
    sims = mat @ qv
    order = np.argsort(-sims)[:k]
    return [Hit(chunks[i].text, chunks[i].topic, float(sims[i]), chunks[i].source, chunks[i].source_url) for i in order]
