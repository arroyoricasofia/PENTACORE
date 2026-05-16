#!/bin/sh# Seed static product images into the uploads volume on container start.
#
# The api-uploads Docker volume is mounted at /app/backend/api/build/uploads.
# When the volume already exists Docker will NOT copy image-layer files into it,
# so we do it here using `find` + `cp` which are universally supported on BusyBox.
#
# Files already in the destination are skipped so real user uploads are never
# overwritten.

SEED_DIR="/app/backend/api/seed-uploads"
DEST_DIR="/app/backend/api/build/uploads"

if [ -d "$SEED_DIR" ]; then
  echo "[entrypoint] Seeding static product images into uploads volume..."

  find "$SEED_DIR" -type f | while IFS= read -r src; do
    rel="${src#"$SEED_DIR/"}"
    dst="$DEST_DIR/$rel"
    if [ ! -f "$dst" ]; then
      mkdir -p "$(dirname "$dst")"
      cp "$src" "$dst"
    fi
  done

  # Ensure Nginx (running as a different user) can read all files
  chmod -R 755 "$DEST_DIR" 2>/dev/null || true

  echo "[entrypoint] Seeding complete."
i

# Hand off to the Node server
ormal server process
exec node bin/server.js
