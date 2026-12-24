"""Point d'entrée FastAPI du moteur IA. Service INTERNE : appelé uniquement par Spring Boot."""
from __future__ import annotations

import hmac
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, Query
from sqlalchemy import func

from .config import settings
from .db import City, KnowledgeChunk, Place, init_db, session
from .errors import EngineError, install_error_handlers

log = logging.getLogger("engine")


def require_token(x_internal_token: str | None = Header(default=None)):
    """Jeton interne partagé avec Spring. Vide côté moteur = désactivé (dev et tests uniquement)."""
    expected = settings.internal_token
    if expected and not hmac.compare_digest(x_internal_token or "", expected):
        raise EngineError(401, "UNAUTHORIZED", "Jeton interne invalide ou absent")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with session() as s:                           # vecteurs compatibles avec le moteur d'embeddings actif
        from .services.retrieval import ensure_embeddings
        ensure_embeddings(s)
    from .nlu import intents
    intents.load_model()                           # charge (ou entraîne) le classifieur avant la 1re requête
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Trip Planner AI engine", version="1.0.0", docs_url="/docs", lifespan=lifespan)
    install_error_handlers(app)

    @app.get("/health")
    def health():
        with session() as s:
            return {"status": "ok", "cities": s.query(func.count(City.id)).scalar(),
                    "chunks": s.query(func.count(KnowledgeChunk.id)).scalar()}

    from .routes import router
    app.include_router(router, prefix="/v1", dependencies=[Depends(require_token)])
    return app


app = create_app()
