# Moteur IA interne (FastAPI). Jamais exposé publiquement : seul le backend Spring l'appelle (jeton X-Internal-Token).
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 HF_HOME=/opt/hf
WORKDIR /app
COPY requirements.txt requirements-ml.txt ./
# torch CPU uniquement (image plus légère) + sentence-transformers pour les embeddings multilingues
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu torch \
    && pip install -r requirements.txt -r requirements-ml.txt
COPY app ./app
COPY data_pipeline ./data_pipeline
COPY training ./training
COPY data/dataset.json ./data/dataset.json
COPY docker-entrypoint.sh ./
# Le modèle d'embeddings est téléchargé une fois à la construction (pas à chaque démarrage)
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2')" \
    && chmod +x docker-entrypoint.sh
RUN python -c "from pathlib import Path; p = Path('docker-entrypoint.sh'); p.write_bytes(p.read_bytes().replace(b'\r\n', b'\n'))"
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --retries=10 CMD python -c "import urllib.request;urllib.request.urlopen('http://localhost:8000/health')"
ENTRYPOINT ["./docker-entrypoint.sh"]
