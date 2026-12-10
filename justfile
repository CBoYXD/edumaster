# EDU_ENV_FILE selects another env file (for example one outside the repository); COMPOSE_PROJECT_NAME
# is read by docker compose itself and overrides the project name in the compose files.
env_file := env_var_or_default("EDU_ENV_FILE", "config/.env")
env := "--env-file " + env_file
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

# Production: check the settings, build, migrate, start, and wait until the services are healthy
deploy:
    sh scripts/deploy/preflight.sh "{{env_file}}"
    {{prod}} up -d --build --wait --wait-timeout 300
    {{prod}} ps --all

prod-ps:
    {{prod}} ps --all

# Stop production without removing volumes (never add -v here: it deletes the database and backups)
prod-down:
    {{prod}} down

prod-logs *services:
    {{prod}} logs -f {{services}}
