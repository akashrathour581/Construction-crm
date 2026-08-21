#!/bin/sh
set -eu

# ---------------------------------------------------------------------------
# Runtime configuration for the built SPA.
#
# Vite inlines `import.meta.env` at build time, which would force a rebuild for
# every environment. Instead the app reads `window.__APP_CONFIG__` first (see
# src/lib/env.ts) and this script regenerates that file from the container's
# environment on every start.
# ---------------------------------------------------------------------------

CONFIG_FILE="/usr/share/nginx/html/config.js"

: "${VITE_API_BASE_URL:=/api}"
: "${VITE_APP_NAME:=ForgeCRM}"

cat > "$CONFIG_FILE" <<EOF
// Generated at container start by docker-entrypoint.sh — do not edit.
window.__APP_CONFIG__ = {
  VITE_API_BASE_URL: "${VITE_API_BASE_URL}",
  VITE_APP_NAME: "${VITE_APP_NAME}"
};
EOF

echo "[entrypoint] API base URL: ${VITE_API_BASE_URL}"

# When invoked as an /docker-entrypoint.d/ hook, nginx's own entrypoint continues.
# When used as the image ENTRYPOINT, hand over to the container command.
if [ "$#" -gt 0 ]; then
  exec "$@"
fi
