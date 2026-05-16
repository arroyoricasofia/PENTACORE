#!/bin/sh
# ── Seed static product images into the uploads volume ───────────────────────
#
# The api-uploads Docker volume is mounted at ./uploads (relative to WORKDIR,
# i.e. /app/backend/api/build/uploads).  When the volume already exists Docker
# will NOT copy image-layer files into it, so we do it ourselves here.
#
# -r  recursive
# -n  no-clobber: never overwrite existing files (preserves real user uploads)
# -p  preserve timestamps / permissions
#
SEED_DIR="/app/backend/api/seed-uploads"
DEST_DIR="/app/backend/api/build/uploads"

if [ -d "$SEED_DIR" ]; then
  echo "[entrypoint] Seeding static product images into uploads volume..."
  cp -rnp "$SEED_DIR/." "$DEST_DIR/"
  chmod -R 755 "$DEST_DIR" 2>/dev/null || true
  echo "[entrypoint] Done."
fi

# Hand off to the normal server process
exec node bin/server.js
