FROM python:3.11-slim

WORKDIR /app

# Sistem bağımlılıkları
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Python bağımlılıkları (cache layer)
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Uygulama kodu
COPY . .

# Çalışma dizinleri
RUN mkdir -p logs data

# Railway PORT env var kullanır
EXPOSE ${PORT:-8080}

USER 1001

# Tek entry point: FastAPI + Bot birlikte
CMD ["python", "run.py"]
