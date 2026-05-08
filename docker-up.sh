#!/usr/bin/env bash
set -euo pipefail

PORTS=(3000 8080 5432 5050)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo "  ██╗     ██╗███████╗███████╗ ██████╗ ██╗   ██╗ █████╗ ██╗  ██╗███████╗"
echo "  ██║     ██║██╔════╝██╔════╝██╔═══██╗██║   ██║██╔══██╗██║ ██╔╝██╔════╝"
echo "  ██║     ██║█████╗  █████╗  ██║   ██║██║   ██║███████║█████╔╝ █████╗  "
echo "  ██║     ██║██╔══╝  ██╔══╝  ██║▄▄ ██║██║   ██║██╔══██║██╔═██╗ ██╔══╝  "
echo "  ███████╗██║██║     ███████╗╚██████╔╝╚██████╔╝██║  ██║██║  ██╗███████╗"
echo "  ╚══════╝╚═╝╚═╝     ╚══════╝ ╚══▀▀═╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝"
echo ""
echo "  Your life isn't random. But it's not not random."
echo ""

# ── Docker check ──────────────────────────────────────────────
if ! docker info &>/dev/null; then
  echo "❌ Docker is not running. Please start Docker and try again."
  exit 1
fi

# ── Port cleanup ──────────────────────────────────────────────
echo "🔍 Checking for port conflicts..."
for PORT in "${PORTS[@]}"; do
  PID=$(lsof -ti tcp:"$PORT" 2>/dev/null || true)
  if [ -n "$PID" ]; then
    echo "  ⚠️  Port $PORT in use (PID $PID) — killing..."
    kill -9 "$PID" 2>/dev/null || true
    sleep 0.3
    echo "  ✓ Port $PORT freed"
  fi
done

# ── Tear down any existing stack cleanly ─────────────────────
echo ""
echo "🧹 Removing any previous containers..."
docker compose down --remove-orphans 2>/dev/null || true

# ── Build & start ─────────────────────────────────────────────
echo ""
echo "🔨 Building images (first run downloads deps — ~2min)..."
docker compose build

echo ""
echo "🚀 Starting services..."
docker compose up -d

# ── Wait for postgres ─────────────────────────────────────────
echo ""
printf "⏳ Waiting for PostgreSQL"
TIMEOUT=90
ELAPSED=0
until docker compose exec -T postgres pg_isready -U lifequake -d lifequake &>/dev/null; do
  sleep 2
  ELAPSED=$((ELAPSED + 2))
  printf "."
  if [ "$ELAPSED" -ge "$TIMEOUT" ]; then
    echo ""
    echo ""
    echo "❌ PostgreSQL did not start in ${TIMEOUT}s. Full logs:"
    echo "────────────────────────────────────────────"
    docker compose logs postgres
    echo "────────────────────────────────────────────"
    echo ""
    echo "💡 Try: ./clean.sh  then  ./docker-up.sh"
    exit 1
  fi
done
echo " ✓"

# ── Wait for backend ──────────────────────────────────────────
printf "⏳ Waiting for backend API"
ELAPSED=0
until curl -sf http://localhost:8080/health &>/dev/null; do
  sleep 2
  ELAPSED=$((ELAPSED + 2))
  printf "."
  if [ "$ELAPSED" -ge 40 ]; then
    echo ""
    echo "❌ Backend did not start. Logs:"
    docker compose logs backend | tail -25
    exit 1
  fi
done
echo " ✓"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║         LifeQuake is LIVE 🌀              ║"
echo "╠══════════════════════════════════════════╣"
echo "║  🌐  http://localhost:3000  (frontend)   ║"
echo "║  🔧  http://localhost:8080  (API)        ║"
echo "║  📡  ws://localhost:8080/ws              ║"
echo "╠══════════════════════════════════════════╣"
echo "║  Seed data:  ./scripts/seed.sh           ║"
echo "║  Logs:       docker compose logs -f      ║"
echo "║  Stop:       ./docker-down.sh            ║"
echo "╚══════════════════════════════════════════╝"
echo ""
