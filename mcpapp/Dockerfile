# syntax=docker/dockerfile:1

FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install project dependencies
RUN pip install --upgrade pip

# Copy only files needed for dependency resolution first
COPY pyproject.toml README.md ./
COPY mcpapp ./mcpapp

RUN pip install --no-cache-dir .

EXPOSE 8000

ENV COGNIZEDA_CONFIG=/app/config.yaml

CMD ["python", "-m", "mcpapp.main"]
