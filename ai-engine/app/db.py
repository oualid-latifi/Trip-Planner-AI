"""Schéma SQLAlchemy du moteur. SQLite en dev/tests, PostgreSQL + pgvector en production."""
from __future__ import annotations

import json
from datetime import datetime, timezone

import numpy as np
from sqlalchemy import (JSON, Boolean, Column, Float, ForeignKey, Integer, String, Text, TypeDecorator,
                        create_engine, event)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

from .config import settings

Base = declarative_base()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class EmbeddingType(TypeDecorator):
    """Vecteur : colonne pgvector sur PostgreSQL, JSON texte ailleurs (SQLite)."""
    impl = Text
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            from pgvector.sqlalchemy import Vector
            return dialect.type_descriptor(Vector())  # dimension libre (pas d'index ANN, jeu de données petit)
        return dialect.type_descriptor(Text())

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        arr = [float(x) for x in value]
        return arr if dialect.name == "postgresql" else json.dumps(arr)

    def compare_values(self, x, y):
        return x is y                      # tableaux numpy de tailles différentes (changement de moteur d'embeddings) : pas de == élément par élément

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if isinstance(value, str):
            return np.array(json.loads(value), dtype=np.float32)
        return np.asarray(value, dtype=np.float32)


class Provenance:
    """Colonnes communes : d'où vient la donnée (licences, ATTRIBUTIONS.md)."""
    source = Column(String(80))
    source_url = Column(String(500))
    updated_at = Column(String(32))          # ISO-8601, date de collecte
    is_estimate = Column(Boolean, default=False, nullable=False)


class City(Base, Provenance):
    __tablename__ = "cities"
    id = Column(Integer, primary_key=True)
    slug = Column(String(80), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    aliases = Column(JSON, default=list)           # variantes, langues, fautes courantes
    country = Column(String(80), nullable=False)
    country_code = Column(String(2), nullable=False)
    wikidata_id = Column(String(20))
    latitude = Column(Float)
    longitude = Column(Float)
    population = Column(Integer)
    description = Column(Text)
    languages = Column(JSON, default=list)
    currency = Column(String(3))
    timezone = Column(String(60))
    best_months = Column(JSON, default=list)       # [1..12]
    budget_low = Column(Float)                     # EUR / jour / personne (estimation)
    budget_medium = Column(Float)
    budget_high = Column(Float)
    tags = Column(JSON, default=list)
    places = relationship("Place", back_populates="city", cascade="all, delete-orphan")


class Place(Base, Provenance):
    __tablename__ = "places"
    id = Column(Integer, primary_key=True)
    city_id = Column(Integer, ForeignKey("cities.id"), nullable=False, index=True)
    osm_id = Column(String(30))
    name = Column(String(200), nullable=False)
    category = Column(String(30), nullable=False)      # museum, historic, viewpoint, park, market, restaurant, cafe, hotel...
    app_category = Column(String(12), nullable=False)  # CULTURE|NATURE|FOOD|SHOPPING|SPORT|RELAX|OTHER
    latitude = Column(Float)
    longitude = Column(Float)
    description = Column(Text)
    opening_hours = Column(String(300))                # brut OSM ; NULL = inconnu
    price_level = Column(Integer)                      # 0 gratuit .. 4 cher ; NULL = inconnu
    visit_minutes = Column(Integer)
    indoor = Column(Boolean)
    popularity = Column(Float, default=0.0)            # 0..1, déduit de la richesse des tags OSM
    tags = Column(JSON, default=list)
    visit_minutes_estimate = Column(Boolean, default=True)
    price_estimate = Column(Boolean, default=True)
    city = relationship("City", back_populates="places")


class Culture(Base, Provenance):
    __tablename__ = "culture"
    id = Column(Integer, primary_key=True)
    city_id = Column(Integer, ForeignKey("cities.id"), nullable=False, index=True)
    kind = Column(String(30), nullable=False)   # customs|etiquette|dress|festivals|phrases|food|religion_holidays|safety
    text = Column(Text, nullable=False)
    language = Column(String(5), default="en")


class Transport(Base, Provenance):
    __tablename__ = "transport"
    id = Column(Integer, primary_key=True)
    city_id = Column(Integer, ForeignKey("cities.id"), nullable=False, index=True)
    mode = Column(String(30), nullable=False)   # airport|train_station|bus_station|local|get_in|get_around
    name = Column(String(200))
    latitude = Column(Float)
    longitude = Column(Float)
    details = Column(Text)


class Climate(Base, Provenance):
    __tablename__ = "climate"
    id = Column(Integer, primary_key=True)
    city_id = Column(Integer, ForeignKey("cities.id"), nullable=False, index=True)
    month = Column(Integer, nullable=False)
    temp_mean_c = Column(Float)
    temp_max_c = Column(Float)
    precip_mm = Column(Float)
    rainy_days = Column(Float)


class KnowledgeChunk(Base, Provenance):
    __tablename__ = "knowledge_chunks"
    id = Column(Integer, primary_key=True)
    city_id = Column(Integer, ForeignKey("cities.id"), nullable=False, index=True)
    topic = Column(String(30), nullable=False, index=True)
    text = Column(Text, nullable=False)
    embedding = Column(EmbeddingType)
    embedding_model = Column(String(120))


_engine = None
_Session = None


def get_engine(url: str | None = None):
    global _engine, _Session
    if _engine is None or url:
        url = url or settings.database_url
        kwargs = {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {"pool_pre_ping": True}
        _engine = create_engine(url, **kwargs)
        _Session = sessionmaker(_engine, expire_on_commit=False)
    return _engine


def session():
    get_engine()
    return _Session()


def init_db(url: str | None = None):
    engine = get_engine(url)
    if engine.dialect.name == "postgresql":
        with engine.begin() as c:
            c.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
    Base.metadata.create_all(engine)
    return engine
