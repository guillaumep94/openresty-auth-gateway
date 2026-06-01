.PHONY: up down logs build clean setup

setup:
	cp .env.example .env

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f

logs-gateway:
	docker compose logs -f gateway

build:
	docker compose build --no-cache

clean:
	docker compose down -v --remove-orphans
