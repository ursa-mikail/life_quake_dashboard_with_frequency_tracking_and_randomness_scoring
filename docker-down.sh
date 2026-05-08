#!/usr/bin/env bash
set -euo pipefail

echo ""
echo "🛑 Stopping LifeQuake..."
docker compose down

echo ""
echo "✅ All services stopped. Data volumes preserved."
echo "   To also remove data: ./clean.sh"
echo ""
