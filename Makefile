COMPOSE	=	docker compose
COMPOSE_DEV	=	docker compose -f docker-compose.dev.yml

svc ?= backend

.DEFAULT_GOAL := help
.PHONY: help env up down build logs ps db clean dev dev-down dev-logs dev-install dev-restart dev-rebuild migration backup backup-list backup-cron

help: ## Prints help for targets with comments
	@cat $(MAKEFILE_LIST) | grep -E '^[a-zA-Z_-]+:.*?## .*$$' | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-30s\033[0m %s\n", $$1, $$2}'

env: ## Creat .env from .env.example if it is not exist
	@test -f .env || (cp .env.example .env && echo ".env created: fill in the secrets, then run make up again")

up: env ## Build and start the full stack (https://localhost)
	$(COMPOSE) up --build -d
	./infrastructure/backups/install-cron.sh

down: ## Stop the continer and keep data
	$(COMPOSE) down

build: ## Build the images
	$(COMPOSE) build

logs: ## Display logs
	$(COMPOSE) logs -f --tail=100

ps: ## Continer status and health
	$(COMPOSE) ps

backup: ## Run one backup immediately
	./infrastructure/backups/backup.sh

backup-list: ## List available backups
	find backups -type f | sort

backup-cron: ## Install or refresh the daily backup cron entry
	./infrastructure/backups/install-cron.sh

db: env ## Start only PostgreSQL
	$(COMPOSE) up -d postgres

clean: ## Remove all project containers, images, networks and volumes
	@read -p "This deletes ALL L9aDar Docker resources. Type y to continue: " ans && [ "$$ans" = "y" ]
	-$(COMPOSE_DEV) down --volumes --rmi all --remove-orphans
	-$(COMPOSE) down --volumes --rmi all --remove-orphans

dev: env ## Development workground with hot reload (http://localhost:5173)
	$(COMPOSE_DEV) up --build

dev-down: ## Stop the development continers, keep data
	$(COMPOSE_DEV) down

dev-logs: ## Display the development logs
	$(COMPOSE_DEV) logs -f --tail=100

dev-install: ## Add one package: make dev-install pkg=express [svc=backend|frontend]
	@test -n "$(pkg)" || (echo "usage: make dev-install pkg=<package> [svc=backend|frontend]" && exit 1)
	$(COMPOSE_DEV) exec $(svc) npm install $(pkg)
	$(COMPOSE_DEV) restart $(svc)

dev-restart: ## Restart the backend after a schema or client change
	$(COMPOSE_DEV) restart backend

dev-rebuild: env ## Clean rebuild after pulled package changes or stale volumes
	$(COMPOSE_DEV) up --build -V

migration: ## Create migration: make migration name=add_friends
	@test -n "$(name)" || (echo "usage: make migration name=<name>" && exit 1)
	$(COMPOSE_DEV) exec backend npx prisma migrate dev --name $(name)
	$(COMPOSE_DEV) restart backend
