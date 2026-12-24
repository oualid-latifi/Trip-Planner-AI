"""Les tests utilisent une base SQLite temporaire chargée avec le jeu de données réel (data/dataset.json)."""
import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp()) / "test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.as_posix()}"
os.environ["INTERNAL_TOKEN"] = ""
os.environ.setdefault("EMBEDDING_BACKEND", "ngram")

import pytest  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def database():
    from data_pipeline.load import load_dataset
    load_dataset(reset=True)


@pytest.fixture(scope="session")
def client(database):
    from fastapi.testclient import TestClient
    from app.main import create_app
    with TestClient(create_app()) as c:
        yield c
