COMPOSE ?= docker compose

.PHONY: init pull up start stop down restart logs ps config fixtures seed reset

init:
	@test -f .env || cp .env.example .env

pull:
	$(COMPOSE) pull

up:
	$(COMPOSE) up -d

start: up

stop:
	$(COMPOSE) stop

down:
	$(COMPOSE) down

restart: down up

logs:
	$(COMPOSE) logs -f wiki

ps:
	$(COMPOSE) ps

config:
	$(COMPOSE) config

fixtures:
	$(COMPOSE) --profile fixtures run --rm fixtures

seed: fixtures

reset:
	$(COMPOSE) down --volumes --remove-orphans
