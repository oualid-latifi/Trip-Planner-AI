"""OPTIONNEL (désactivé par défaut) : reformulation locale via Ollama. Ne reçoit que la réponse déjà construite
à partir des données et ne doit RIEN ajouter. En cas d'échec, la réponse d'origine est renvoyée telle quelle."""
from __future__ import annotations

import logging
import re

import httpx

from ..config import settings

log = logging.getLogger("engine.ollama")


def rephrase(text: str, lang: str) -> str:
    prompt = ("Rephrase the following travel assistant reply in a friendly tone, in " + ("French" if lang == "fr" else "English") +
              ". Keep every number, name and fact EXACTLY as is. Do not add anything new.\n\n" + text)
    try:
        r = httpx.post(f"{settings.ollama_url}/api/generate", json={"model": settings.ollama_model, "prompt": prompt, "stream": False},
                       timeout=15)
        r.raise_for_status()
        out = r.json().get("response", "").strip()
    except Exception as exc:  # moteur absent, timeout... : on garde le texte factuel
        log.warning("Ollama indisponible (%s) : réponse non reformulée", type(exc).__name__)
        return text
    nums = lambda t: sorted(re.findall(r"\d+(?:[.,]\d+)?", t))
    return out if out and nums(out) == nums(text) else text    # garde-fou : tout chiffre modifié => on refuse la reformulation
