"""Shared helper utilities for CognizEDA MCP handlers."""

from __future__ import annotations

import base64
from contextlib import contextmanager
from typing import Any, Dict, Iterator, Sequence

import anyio

from app.services.eda_client import EDAClient, DownloadedFile


@contextmanager
def get_eda_client() -> Iterator[EDAClient]:
    """Context manager that instantiates and disposes the EDA client."""
    client = EDAClient()
    try:
        yield client
    finally:
        client.close()


async def run_blocking(func, /, *args, **kwargs):
    """Run a blocking function in a worker thread."""
    return await anyio.to_thread.run_sync(lambda: func(*args, **kwargs))


def serialize_model(model) -> Dict[str, Any]:
    """Serialize a Pydantic model (v2) into a JSON-ready dict."""
    return model.model_dump(mode="json")


def serialize_model_list(models: Sequence) -> Sequence[Dict[str, Any]]:
    """Serialize a sequence of models."""
    return [serialize_model(m) for m in models]


def encode_downloaded_file(file: DownloadedFile, *, encoding: str = "base64") -> Dict[str, Any]:
    """Convert a DownloadedFile into a structured payload."""
    if encoding not in {"base64", "text"}:
        raise ValueError("encoding must be 'base64' or 'text'")

    if encoding == "base64":
        payload = base64.b64encode(file.content).decode("ascii")
    else:
        payload = file.content.decode("utf-8", errors="replace")

    return {
        "filename": file.filename,
        "content_type": file.content_type,
        "content": payload,
        "encoding": encoding,
        "size_bytes": len(file.content),
    }
