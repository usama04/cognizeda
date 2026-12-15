# CognizEDA MCP server

Optional MCP server in front of the CognizEDA API. Setup is in the [repository README](../README.md).

```bash
cp config.example.yaml config.yaml
uv sync
uv run python main.py
```

`config.yaml` is local and gitignored. The committed example points at `http://localhost:5050`.
