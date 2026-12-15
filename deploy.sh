#!/bin/bash
# Build the Solid.js frontend and deploy it into PocketBase's pb_public.
# Writes INTO the existing pb_public dir on purpose: it is a bind mount, so
# replacing the directory itself would leave the container serving a dead inode.
set -euo pipefail

APP="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FE="$APP/frontend"
PUB="$APP/backend/pb_public"

export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh" >/dev/null 2>&1

cd "$FE"

echo "== install =="
pnpm install --frozen-lockfile

echo "== build =="
pnpm build

echo "== deploy -> pb_public =="
cp -a "$PUB/index.html" "$PUB/index.html.prev" 2>/dev/null || true
cp -a "$FE/dist/." "$PUB/"

# prune orphaned hashed bundles (assets/ only)
if [ -d "$PUB/assets" ]; then
  for f in "$PUB/assets"/*; do
    [ -e "$f" ] || continue
    b="$(basename "$f")"
    [ -e "$FE/dist/assets/$b" ] || rm -f "$f"
  done
fi

echo "== verify =="
curl -s -o /dev/null -w "  local app: %{http_code}\n" http://localhost:8091/
echo "  deployed $(date '+%Y-%m-%d %H:%M:%S')"
