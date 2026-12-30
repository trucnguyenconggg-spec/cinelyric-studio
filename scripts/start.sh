#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"

cleanup() {
  echo ""
  echo "[INFO] Stopping CineLyric Studio..."
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "=========================================="
echo "  Starting CineLyric Studio"
echo "  Backend API : http://localhost:${BACKEND_PORT}"
echo "  Web Studio  : http://localhost:${FRONTEND_PORT}"
echo "=========================================="

"$ROOT_DIR/backend/.venv/bin/uvicorn" main:app \
  --app-dir "$ROOT_DIR/backend" \
  --host 0.0.0.0 \
  --port "$BACKEND_PORT" \
  --reload &

npm --workspace=frontend run dev -- --host 0.0.0.0 --port "$FRONTEND_PORT" &

wait
