createdb:
	docker exec -it postgres createdb --username=postgres --owner=postgres cognizeda

dropdb:
	docker exec -it postgres dropdb --username=postgres cognizeda

install-all:
	pip install -r requirements.txt

run:
	python main.py

generate:
	alembic revision --autogenerate -m "$(message)"

migrate-up:
	alembic upgrade head

migrate-down:
	alembic downgrade -1

migrate-down-all:
	alembic downgrade base

PHONY: createdb dropdb install-all run generate migrate-up migrate-down migrate-down-all