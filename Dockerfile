# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Production image: build the SPA, then serve the static bundle from nginx.
#
# The API base URL is NOT baked in at build time. `docker-entrypoint.sh` writes
# /usr/share/nginx/html/config.js at container start, so the same image can be
# promoted from staging to production by changing an environment variable.
# ---------------------------------------------------------------------------

# ------------------------------- build stage -------------------------------
FROM node:22-alpine AS build

WORKDIR /app

# pnpm via corepack. The version comes from `packageManager` in package.json, so the
# image installs exactly what a developer has locally.
RUN corepack enable
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0

# Copy manifests first so dependency installation is cached independently of source.
COPY package.json pnpm-lock.yaml ./
# Strict: a lockfile that has drifted from package.json should fail the build loudly
# rather than silently resolving different versions than were tested.
RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build


# ------------------------------ runtime stage ------------------------------
FROM nginx:1.27-alpine AS runtime

# Non-root: nginx workers already drop privileges, but the entrypoint should not
# need root either.
RUN apk add --no-cache tini

COPY --from=build /app/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/docker-entrypoint.sh /docker-entrypoint.d/40-app-config.sh

RUN chmod +x /docker-entrypoint.d/40-app-config.sh

# Defaults; override with `docker run -e VITE_API_BASE_URL=...`
ENV VITE_API_BASE_URL=/api \
    VITE_APP_NAME=ForgeCRM

EXPOSE 8080

# 127.0.0.1, not localhost: inside the container `localhost` resolves to ::1 first and
# nginx listens on IPv4 only, so the probe would fail with "connection refused" while the
# site is perfectly reachable from outside.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:8080/healthz || exit 1

ENTRYPOINT ["/sbin/tini", "--", "/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
