FROM python:3.12-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY pyproject.toml .
RUN pip install --no-cache-dir .

# Copy source code
COPY src/ src/
COPY scripts/ scripts/

EXPOSE 8000

# Create non-root user for security
RUN useradd --uid 1001 --no-create-home --shell /bin/false appuser
USER appuser

# Exec form with shell wrapper — ensures ${PORT:-8000} is expanded at runtime by Railway
# force-rebuild: cache bust for Railway
CMD ["sh", "-c", "uvicorn src.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
