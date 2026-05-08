#!/usr/bin/env bash
set -euo pipefail

PORTS=(3000 8080 5432 5050)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo ""
echo "🧹 LifeQuake FULL CLEAN"
echo "   Removes all containers, images, volumes, and frees ports."
echo ""
read -rp "Are you sure? [y/N] " confirm
if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
  echo "Cancelled."
  exit 0
fi

echo ""
echo "🛑 Stopping containers..."
docker compose down --volumes --remove-orphans 2>/dev/null || true

echo "🗑️  Removing images..."
docker rmi lifequake-backend lifequake-frontend 2>/dev/null || true

echo "🗑️  Removing volumes..."
# Remove both possible volume names (in case of rename between versions)
docker volume rm lifequake_postgres_data 2>/dev/null || true

echo "🔓 Freeing ports..."
for PORT in "${PORTS[@]}"; do
  PID=$(lsof -ti tcp:"$PORT" 2>/dev/null || true)
  if [ -n "$PID" ]; then
    echo "  Killing PID $PID on port $PORT"
    kill -9 "$PID" 2>/dev/null || true
  fi
done

echo ""
read -rp "Also run docker system prune (removes ALL unused Docker resources)? [y/N] " prune
if [[ "$prune" =~ ^[Yy]$ ]]; then
  docker system prune -f
fi

echo ""
echo "✅ Clean complete. Run ./docker-up.sh to start fresh."
echo ""
