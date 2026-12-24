"""Mesure la latence réelle (chat, itinéraire) sur la base locale. python -m training.latency"""
import statistics as st
import time
import warnings

warnings.filterwarnings("ignore")
from fastapi.testclient import TestClient

from app.main import create_app

CHAT = ["hello", "tell me about Marrakech", "what is the weather in Fes in July", "où manger à Casablanca ?", "how much for 5 days in Rabat",
        "recommend a beach destination for 2000 EUR", "compare Marrakech and Fes", "what to visit in Tangier", "bonjour", "help"]
GEN = [("Marrakech", 3), ("Casablanca", 5), ("Fès", 7), ("Rabat", 14), ("Tangier", 4)]


def pct(v, p):
    v = sorted(v)
    return v[min(len(v) - 1, int(len(v) * p))]


with TestClient(create_app()) as c:
    c.post("/v1/chat", json={"message": "warmup"})
    chat, gen = [], []
    for _ in range(3):
        for m in CHAT:
            t = time.perf_counter(); r = c.post("/v1/chat", json={"message": m}); chat.append(time.perf_counter() - t); assert r.status_code == 200
        for city, d in GEN:
            t = time.perf_counter(); r = c.post("/v1/itineraries/generate", json={"destination": city, "days": d, "budget": 1500, "currency": "EUR"}); gen.append(time.perf_counter() - t)
            assert r.status_code == 200, r.text
print(f"chat      n={len(chat)} médiane={st.median(chat)*1000:.0f} ms  p95={pct(chat,.95)*1000:.0f} ms  max={max(chat)*1000:.0f} ms (cible < 2000)")
print(f"itinéraire n={len(gen)} médiane={st.median(gen)*1000:.0f} ms  p95={pct(gen,.95)*1000:.0f} ms  max={max(gen)*1000:.0f} ms (cible < 5000)")
