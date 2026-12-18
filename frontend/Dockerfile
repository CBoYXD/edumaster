# syntax=docker/dockerfile:1.7
# Targets:
#   dev      - Vite dev server with hot reload; the sources are bind-mounted by docker-compose.yml
#   build    - installs dependencies and runs `vite build`
#   runtime  - nginx serving the static build (default target)
#
#   docker build --target runtime frontend

FROM oven/bun:1 AS base
WORKDIR /app

FROM base AS dev
EXPOSE 3000
# Dependencies are installed at container start into the node_modules volume (see docker-compose.yml).
CMD ["sh", "-c", "bun install --frozen-lockfile && exec bun run dev"]

FROM base AS build
# Manifests first: the install layer stays cached until the manifest or the lockfile changes.
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile
COPY . .
ARG SITE_ADDRESS
RUN bun run build

FROM nginx:1.29-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
