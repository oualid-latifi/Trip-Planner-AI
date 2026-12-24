"""Configuration du moteur IA (variables d'environnement, jamais de secret dans le code)."""
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    database_url: str = f"sqlite:///{(ROOT / 'data' / 'engine.db').as_posix()}"
    internal_token: str = ""            # vide = pas d'authentification (dev/tests uniquement)
    embedding_backend: str = "auto"     # auto | ngram | st
    st_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    confidence_threshold: float = 0.45
    ollama_enabled: bool = False
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2:3b"
    # Taux indicatifs (1 EUR = x) pour afficher les budgets dans la devise du voyage. À ajuster.
    eur_rates: dict[str, float] = {"EUR": 1.0, "MAD": 10.8, "USD": 1.08, "GBP": 0.85}


settings = Settings()
