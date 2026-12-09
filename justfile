env := "--env-file config/.env"
dc := "docker compose " + env
prod := "docker compose " + env + " -f docker-compose.prod.yml"

# List all commands
default:
    @just --list

# Start the dev stack (db, migrations, api, frontend)
up:
    {{dc}} up -d --build

# Stop the dev stack (data stays in the pgdata volume)
down:
    {{dc}} down

ps:
    {{dc}} ps --all

# Follow logs: `just logs api frontend`
logs *services:
    {{dc}} logs -f {{services}}

restart *services:
    {{dc}} restart {{services}}

# Shell in a container (default: api)
sh service="api":
    {{dc}} exec {{service}} sh

psql:
    {{dc}} exec db psql -U edumaster -d edumaster

migrate:
    {{dc}} run --rm migrate

# Create a migration from model changes: just revision "add something"
revision message:
    {{dc}} run --rm migrate alembic revision --autogenerate -m "{{message}}"

# Add a Python dependency: just uv-add httpx
uv-add *packages:
    {{dc}} run --rm --no-deps api uv add --no-sync {{packages}}

# Backend checks (run in the api container)
api-check:
    {{dc}} run --rm --no-deps api sh -c "ruff check . && ruff format --check . && mypy src"

api-test:
    {{dc}} run --rm --no-deps api pytest

# Frontend checks
front-check:
    cd frontend && bun run typecheck && bun run lint && bun test

# Production: build and (re)start everything
deploy:
    {{prod}} up -d --build

prod-logs *services:
    {{prod}} logs -f {{services}}
