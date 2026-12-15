# CognizEDA

Web-based electronics design tool. The schematic and symbol editors run in the browser, store designs as KiCad files, and expose the same operations over a REST API so a person and an agent can edit the same project.

The canvas is the working copy. KiCad schematic and symbol files are generated when you save or export.

## What is included

- **Frontend** (`frontend/`) — React, TypeScript, Vite, and Konva. Schematic editor, symbol editor, component library, and project navigation.
- **Backend** (`backend/`) — FastAPI. Projects, schematics, symbols, footprints, and a component library. Files go to S3-compatible storage. PostgreSQL holds the project data.
- **MCP server** (`mcpapp/`) — optional [Model Context Protocol](https://modelcontextprotocol.io) server that calls the backend so an agent can search components and work with schematics.
- **UI mockups** (`UIUX/`) — static HTML sketches of the main screens.

Interactive API docs are served at `http://localhost:5050/docs` while the backend is running in debug mode.

## Requirements

- Node.js 20+
- Python 3.11
- PostgreSQL 14+
- An S3-compatible bucket (AWS S3 or MinIO)
- Docker, only if you build the container images or use the database helper targets

## Setup

### 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.template .env
```

Edit `backend/.env`. The template lists every variable. Point `PG_DEV_URL` and `PG_MIGRATIONS_URL` at your database, and fill in the S3 credentials. `.env` is gitignored.

Create the database and apply migrations:

```bash
# from backend/, with the virtualenv active
alembic upgrade head
python main.py
```

The API listens on port 5050.

From the repository root, `make backend-install` and `make migrate-up` do the same install and migration steps. `make db-createdb` creates a database named `cognizeda` inside a Docker container already named `postgres`.

### 2. Frontend

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The dev server runs on port 5173 and talks to `http://localhost:5050/api/v1`.

`VITE_BASE_PATH` is `/` for local development. Set it to a prefix such as `/cognizeda` only when the built app is served under that path. `VITE_API_BASE_URL` must match wherever the API is hosted.

### 3. MCP server (optional)

```bash
cd mcpapp
cp config.example.yaml config.yaml
uv sync
uv run python main.py
```

`config.yaml` is gitignored. The example file points the server at `http://localhost:5050`.

## Docker

From the repository root:

```bash
make build     # backend, frontend, and MCP images
make deploy    # run all three
make stop
```

The backend container does not receive secrets from the image. Pass them at runtime, for example:

```bash
docker run -d --name cognizeda-backend --env-file backend/.env -p 5050:5050 cognizeda-backend:alpine-3.11.4
```

`make help` lists the individual image and log targets.

## Project layout

```
backend/     FastAPI app, SQLAlchemy models, Alembic migrations
frontend/    React editor
mcpapp/      MCP server and ChatGPT widgets
UIUX/        Static screen mockups
```

## License

[MIT](LICENSE)
