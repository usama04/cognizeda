# Unified Makefile for CognizEDA2 (root)

# ===== Variables (override via env or CLI) =====
BACKEND_DIR            ?= backend
FRONTEND_DIR           ?= frontend
MCPAPP_DIR             ?= mcpapp

BACKEND_IMAGE          ?= cognizeda-backend:alpine-3.11.4
BACKEND_CONTAINER      ?= cognizeda-backend
BACKEND_HOST_PORT      ?= 5050
BACKEND_CONTAINER_PORT ?= 5050

FRONTEND_IMAGE         ?= cognizeda-frontend:nginx
FRONTEND_CONTAINER     ?= cognizeda-frontend
FRONTEND_HOST_PORT     ?= 8080
FRONTEND_CONTAINER_PORT?= 80

MCPAPP_IMAGE           ?= cognizeda-mcp:python
MCPAPP_CONTAINER       ?= cognizeda-mcp
MCPAPP_HOST_PORT       ?= 8000
MCPAPP_CONTAINER_PORT  ?= 8000

# Public backend URL used by the frontend at build-time
BACKEND_SERVICE_URL   ?= localhost/cognizedaapi
API_BASE_PATH         ?= https://$(BACKEND_SERVICE_URL)/api/v1


# Resolve absolute paths and provide a safe directory runner
BACKEND_PATH := $(abspath $(BACKEND_DIR))
FRONTEND_PATH := $(abspath $(FRONTEND_DIR))
MCPAPP_PATH := $(abspath $(MCPAPP_DIR))

define run_in_dir
@if [ "$(CURDIR)" = "$(abspath $(1))" ]; then \
  ( $(2) ); \
else \
  ( cd "$(abspath $(1))" && $(2) ); \
fi
endef


# ===== Help =====
.PHONY: help
help:
	@echo "CognizEDA2 - root Makefile"
	@echo ""
	@echo "Backend:"
	@echo "  make backend-install        Install Python deps locally"
	@echo "  make backend-build          Build backend Docker image"
	@echo "  make backend-deploy         Run backend container (port $(BACKEND_HOST_PORT):$(BACKEND_CONTAINER_PORT))"
	@echo "  make backend-redeploy       Rebuild + restart backend container"
	@echo "  make backend-stop           Stop/remove backend container"
	@echo "  make backend-logs           Tail backend logs"
	@echo "  make migrate-generate message=msg  Create Alembic revision"
	@echo "  make migrate-up             Alembic upgrade head"
	@echo "  make migrate-down           Alembic downgrade -1"
	@echo "  make migrate-down-all       Alembic downgrade base"
	@echo "  make db-createdb            Create Postgres DB in container 'postgres'"
	@echo "  make db-dropdb              Drop Postgres DB in container 'postgres'"
	@echo ""
	@echo "Frontend:"
	@echo "  make frontend-install       Install Node deps locally (npm ci)"
	@echo "  make frontend-build         Build frontend Docker image"
	@echo "  make frontend-deploy        Run frontend container (port $(FRONTEND_HOST_PORT):$(FRONTEND_CONTAINER_PORT))"
	@echo "  make frontend-redeploy      Rebuild + restart frontend container"
	@echo "  make frontend-stop          Stop/remove frontend container"
	@echo "  make frontend-logs          Tail frontend logs"
	@echo ""
	@echo "MCP App:"
	@echo "  make mcpapp-build          Build MCP server Docker image"
	@echo "  make mcpapp-deploy         Run MCP server container (port $(MCPAPP_HOST_PORT):$(MCPAPP_CONTAINER_PORT))"
	@echo "  make mcpapp-redeploy       Rebuild + restart MCP server container"
	@echo "  make mcpapp-stop           Stop/remove MCP server container"
	@echo "  make mcpapp-logs           Tail MCP server logs"
	@echo ""
	@echo "Combined:"
	@echo "  make install-all            Install backend + frontend deps locally"
	@echo "  make build                  Build backend + frontend + MCP images"
	@echo "  make deploy                 Run backend + frontend + MCP containers"
	@echo "  make redeploy               Rebuild + restart all containers"
	@echo "  make stop                   Stop/remove backend + frontend + MCP containers"
	@echo "  make prune-images           Prune dangling Docker images"


# ===== Backend (local dev helpers) =====
.PHONY: backend-install backend-run
backend-install:
	$(call run_in_dir,$(BACKEND_PATH), pip install -r requirements.txt)

backend-run:
	$(call run_in_dir,$(BACKEND_PATH), python main.py)


# ===== Backend (docker) =====
.PHONY: backend-build backend-deploy backend-redeploy backend-stop backend-logs
backend-build:
	docker build -t $(BACKEND_IMAGE) $(BACKEND_DIR)

backend-deploy:
	-docker rm -f $(BACKEND_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(BACKEND_CONTAINER) -p $(BACKEND_HOST_PORT):$(BACKEND_CONTAINER_PORT) $(BACKEND_IMAGE)

backend-redeploy: backend-build
	-docker rm -f $(BACKEND_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(BACKEND_CONTAINER) -p $(BACKEND_HOST_PORT):$(BACKEND_CONTAINER_PORT) $(BACKEND_IMAGE)
	$(MAKE) prune-images

backend-stop:
	docker rm -f $(BACKEND_CONTAINER) || true

backend-logs:
	docker logs -f $(BACKEND_CONTAINER)


# ===== Alembic migrations (exec locally in backend dir) =====
.PHONY: migrate-generate migrate-up migrate-down migrate-down-all
migrate-generate:
	$(call run_in_dir,$(BACKEND_PATH), alembic revision --autogenerate -m "$(message)")

migrate-up:
	$(call run_in_dir,$(BACKEND_PATH), alembic upgrade head)

migrate-down:
	$(call run_in_dir,$(BACKEND_PATH), alembic downgrade -1)

migrate-down-all:
	$(call run_in_dir,$(BACKEND_PATH), alembic downgrade base)


# ===== Database convenience (expects a container named 'postgres') =====
.PHONY: db-createdb db-dropdb
db-createdb:
	docker exec -it postgres createdb --username=postgres --owner=postgres cognizeda

db-dropdb:
	docker exec -it postgres dropdb --username=postgres cognizeda


# ===== Frontend (docker) =====
.PHONY: frontend-install frontend-build frontend-deploy frontend-redeploy frontend-stop frontend-logs
frontend-install:
	$(call run_in_dir,$(FRONTEND_PATH), npm ci)

frontend-build:
	docker build \
		--build-arg VITE_API_BASE_URL=$(API_BASE_PATH) \
		--build-arg VITE_BASE_PATH=/cognizeda \
		-t $(FRONTEND_IMAGE) $(FRONTEND_DIR)

frontend-deploy:
	-docker rm -f $(FRONTEND_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(FRONTEND_CONTAINER) -p $(FRONTEND_HOST_PORT):$(FRONTEND_CONTAINER_PORT) $(FRONTEND_IMAGE)

frontend-redeploy: frontend-build
	-docker rm -f $(FRONTEND_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(FRONTEND_CONTAINER) -p $(FRONTEND_HOST_PORT):$(FRONTEND_CONTAINER_PORT) $(FRONTEND_IMAGE)
	$(MAKE) prune-images

frontend-stop:
	docker rm -f $(FRONTEND_CONTAINER) || true

frontend-logs:
	docker logs -f $(FRONTEND_CONTAINER)


# ===== MCP App (docker) =====
.PHONY: mcpapp-build mcpapp-deploy mcpapp-redeploy mcpapp-stop mcpapp-logs
mcpapp-build:
	docker build -t $(MCPAPP_IMAGE) $(MCPAPP_DIR)

mcpapp-deploy:
	-docker rm -f $(MCPAPP_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(MCPAPP_CONTAINER) -p $(MCPAPP_HOST_PORT):$(MCPAPP_CONTAINER_PORT) $(MCPAPP_IMAGE)

mcpapp-redeploy: mcpapp-build
	-docker rm -f $(MCPAPP_CONTAINER) >/dev/null 2>&1 || true
	docker run -d --name $(MCPAPP_CONTAINER) -p $(MCPAPP_HOST_PORT):$(MCPAPP_CONTAINER_PORT) $(MCPAPP_IMAGE)
	$(MAKE) prune-images

mcpapp-stop:
	docker rm -f $(MCPAPP_CONTAINER) || true

mcpapp-logs:
	docker logs -f $(MCPAPP_CONTAINER)


# ===== Combined =====
.PHONY: install-all build deploy redeploy stop prune-images
install-all: backend-install frontend-install

build: backend-build frontend-build mcpapp-build

deploy: backend-deploy frontend-deploy mcpapp-deploy

redeploy: backend-redeploy frontend-redeploy mcpapp-redeploy

stop: backend-stop frontend-stop mcpapp-stop

prune-images:
	docker image prune -f

