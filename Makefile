COMPOSE	=	docker compose

.DEFAULT_GOAL := help
.PHONY: help env up down build logs ps db clean backup backup-list backup-cron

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
	-$(COMPOSE) down --volumes --rmi all --remove-orphans
