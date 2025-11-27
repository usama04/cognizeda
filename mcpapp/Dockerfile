# syntax=docker/dockerfile:1

FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_PROJECT_ENV=.venv

WORKDIR /app

# Install uv
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir uv

# Copy project metadata and install deps
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --frozen --no-dev

# Copy the application source
COPY . .

EXPOSE 8000

ENV COGNIZEDA_CONFIG=/app/config.yaml

CMD ["uv", "run", "python", "-m", "main"]
