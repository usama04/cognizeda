createdb:
	docker exec -it postgres createdb --username=postgres --owner=postgres cognizeda

dropdb:
	docker exec -it postgres dropdb --username=postgres cognizeda

install-all:
	pip install -r requirements.txt

build:
	docker build -t cognizeda .

deploy:
	docker run -d --name cognizeda -p 5050:5050 cognizeda

redeploy:
	docker build -t cognizeda .
	docker rm -f cognizeda
	docker run -d --name cognizeda -p 5050:5050 cognizeda
	docker image prune -f

run:
	python main.py

delete:
	docker rm -f cognizeda
	docker rmi cognizeda

generate:
	alembic revision --autogenerate -m "$(message)"

migrate-up:
	alembic upgrade head

migrate-down:
	alembic downgrade -1

migrate-down-all:
	alembic downgrade base

PHONY: createdb dropdb install-all build deploy redeploy run generate migrate-up migrate-down migrate-down-all delete