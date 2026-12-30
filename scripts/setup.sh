#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "=========================================="
echo "  CineLyric Studio — Environment Setup"
echo "=========================================="

# 1. Check & install FFmpeg
if command -v ffmpeg >/dev/null 2>&1; then
  echo "[OK] FFmpeg found: $(ffmpeg -version | head -n 1)"
else
  echo "[INFO] FFmpeg not found. Attempting installation..."
  if command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg libsndfile1
  elif command -v brew >/dev/null 2>&1; then
    brew install ffmpeg libsndfile
  else
    echo "[ERROR] Please install FFmpeg manually and re-run this script."
    exit 1
  fi
fi

# 2. Check Python & Node
python3 --version
node --version
npm --version

# 3. Setup Python virtual environment
if [ ! -d "$ROOT_DIR/backend/.venv" ]; then
  echo "[INFO] Creating Python virtual environment in backend/.venv..."
  python3 -m venv "$ROOT_DIR/backend/.venv"
fi

echo "[INFO] Installing Python backend dependencies..."
"$ROOT_DIR/backend/.venv/bin/pip" install --upgrade pip "setuptools<81" wheel -q
"$ROOT_DIR/backend/.venv/bin/pip" install --no-build-isolation -r "$ROOT_DIR/backend/requirements.txt" || \
  "$ROOT_DIR/backend/.venv/bin/pip" install -r "$ROOT_DIR/backend/requirements.txt"

# 4. Install Node workspace dependencies (Remotion + Frontend)
echo "[INFO] Installing Node.js dependencies (Remotion + Frontend)..."
npm install

# 5. Ensure runtime directories exist & fetch 4 free Mixkit Dark Cold demo videos if empty
mkdir -p "$ROOT_DIR/assets/videos" "$ROOT_DIR/workspace"
if [ -z "$(ls -A "$ROOT_DIR/assets/videos"/*.mp4 2>/dev/null || true)" ]; then
  echo "[INFO] Downloading 4 free Mixkit Dark Cold Cinematic demo videos into assets/videos/..."
  curl -sSL -A "Mozilla/5.0" "https://assets.mixkit.co/videos/25375/25375-720.mp4" -o "$ROOT_DIR/assets/videos/01_rain_cinematic.mp4" || true
  curl -sSL -A "Mozilla/5.0" "https://assets.mixkit.co/videos/30605/30605-720.mp4" -o "$ROOT_DIR/assets/videos/02_night_cinematic.mp4" || true
  curl -sSL -A "Mozilla/5.0" "https://assets.mixkit.co/videos/9678/9678-720.mp4" -o "$ROOT_DIR/assets/videos/03_fog_cinematic.mp4" || true
  curl -sSL -A "Mozilla/5.0" "https://assets.mixkit.co/videos/6890/6890-720.mp4" -o "$ROOT_DIR/assets/videos/04_rain_mood.mp4" || true
fi

echo "=========================================="
echo "  Setup complete!"
echo "  Run './scripts/start.sh' to launch."
echo "=========================================="
