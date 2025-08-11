# syntax=docker/dockerfile:1

# Builder stage: build wheels with all native deps available
FROM python:3.11.4-alpine AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apk add --no-cache \
    build-base \
    python3-dev \
    pkgconfig \
    libffi-dev \
    cairo-dev \
    pango-dev \
    gdk-pixbuf-dev \
    libxml2-dev \
    libxslt-dev \
    postgresql-dev \
    imagemagick-dev

WORKDIR /app

# Install deps as wheels first for reproducibility and to allow a slim runtime
COPY requirements.txt ./
RUN pip install --upgrade pip && \
    pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt


# Runtime stage: only runtime libs + install from prebuilt wheels
FROM python:3.11.4-alpine AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=5050

# Runtime shared libraries required by the app and its wheels
RUN apk add --no-cache \
    cairo \
    pango \
    gdk-pixbuf \
    libxml2 \
    libxslt \
    postgresql-libs \
    imagemagick

WORKDIR /app

COPY --from=builder /wheels /wheels
COPY . .

RUN pip install --no-cache-dir --no-index --find-links=/wheels -r requirements.txt && \
    rm -rf /wheels

EXPOSE 5050

# Run using uvicorn so we don't rely on __main__ guard
CMD ["sh", "-c", "uvicorn main:app --host ${HOST} --port ${PORT}"]


