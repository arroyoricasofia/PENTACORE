#!/bin/sh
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

  chmod -R 755 "$DEST_DIR" 2>/dev/null || true
  echo "[entrypoint] Seeding complete."
fi

exec node bin/server.js
