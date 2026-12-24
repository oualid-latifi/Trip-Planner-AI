"""Contrats d'entrée/sortie du moteur (validés par Pydantic)."""
from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

Language = Literal["en", "fr", "ar"]


class HistoryTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    conversationId: Optional[str] = Field(default=None, max_length=64)
    message: str = Field(min_length=1, max_length=2000)
    language: Optional[Language] = None
    history: list[HistoryTurn] = Field(default_factory=list, max_length=40)
    context: dict[str, Any] = Field(default_factory=dict)

    @field_validator("message")
    @classmethod
    def _not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("le message ne peut pas être vide")
        return v.strip()


class ActivityOut(BaseModel):
    name: str
    description: Optional[str] = None
    locationName: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    startTime: Optional[str] = None
    durationMinutes: Optional[int] = None
    estimatedCost: Optional[float] = None
    category: str = "OTHER"


class DayOut(BaseModel):
    dayNumber: int
    title: Optional[str] = None
    activities: list[ActivityOut]


class ItineraryOut(BaseModel):
    title: str
    destination: str
    estimatedBudget: Optional[float] = None
    days: list[DayOut]


class SourceOut(BaseModel):
    source: Optional[str] = None
    url: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    intent: str
    confidence: float
    entities: dict[str, Any]
    context: dict[str, Any]
    suggestions: list[str]
    itinerary: Optional[ItineraryOut] = None
    replaceExisting: bool = False
    sources: list[SourceOut] = Field(default_factory=list)


class GenerateRequest(BaseModel):
    destination: str = Field(min_length=1, max_length=200)
    days: int = Field(ge=1, le=30)
    startDate: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    budget: Optional[float] = Field(default=None, ge=0)
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    travelers: int = Field(default=1, ge=1, le=50)
    interests: list[str] = Field(default_factory=list, max_length=10)
    pace: Literal["relaxed", "balanced", "intense"] = "balanced"
    language: Language = "fr"


class ModifyRequest(BaseModel):
    instruction: str = Field(min_length=1, max_length=1000)
    itinerary: ItineraryOut
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    travelers: int = Field(default=1, ge=1, le=50)
    interests: list[str] = Field(default_factory=list, max_length=10)
    language: Language = "fr"


class RecommendRequest(BaseModel):
    budget: Optional[float] = Field(default=None, ge=0)          # total du voyage
    currency: str = Field(default="EUR", min_length=3, max_length=3)
    days: Optional[int] = Field(default=None, ge=1, le=30)
    travelers: int = Field(default=1, ge=1, le=50)
    interests: list[str] = Field(default_factory=list, max_length=10)
    month: Optional[int] = Field(default=None, ge=1, le=12)
    style: Optional[Literal["budget", "comfort", "luxury"]] = None
    period: Optional[str] = Field(default=None, max_length=50)      # ex. « juillet », « summer » (converti en mois si month absent)
    limit: int = Field(default=6, ge=1, le=20)
    language: Language = "fr"


class Recommendation(BaseModel):
    city: str
    country: str
    score: float
    estimatedBudget: Optional[float]
    reasons: list[str]
