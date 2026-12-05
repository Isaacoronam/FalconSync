#!/usr/bin/env bash
#
# FalconSync — despliegue en el servidor institucional.
#
# Uso:
#   APP_DIR=/var/www/prj14-FalconSync BRANCH=main ./deploy.sh
#
# Requisitos:
#   - Node.js 26.13 y npm disponibles.
#   - PM2 instalado globalmente.
#   - projects/backend/.env creado en el servidor (no versionado).
#   - MongoDB accesible y con replica set si se usan conservación, evidencia o RAG.
#
# No ejecuta la suite completa de pruebas: eso corresponde a CI. El script valida
# dependencias, build y salud de la API antes de declarar el despliegue.

set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/prj14-FalconSync}"
BRANCH="${BRANCH:-main}"
API_PORT="${API_PORT:-18514}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${API_PORT}/api/health}"

cd "$APP_DIR"

echo "==> FalconSync deploy: $APP_DIR (rama $BRANCH)"

if [ ! -f projects/backend/.env ]; then
  echo "ERROR: falta projects/backend/.env. Crealo en el servidor y no lo versiones." >&2
  exit 1
fi

if git ls-files --error-unmatch projects/backend/.env >/dev/null 2>&1; then
  echo "ERROR: projects/backend/.env está versionado. Elimínalo del índice antes de desplegar." >&2
  exit 1
fi

echo "==> Actualizando código"
git fetch --prune origin
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

echo "==> Instalando dependencias"
npm ci --prefix projects/backend
npm ci --prefix projects/frontend

echo "==> Build de la SPA"
npm --prefix projects/frontend run build

echo "==> Preparando logs"
mkdir -p projects/backend/logs

echo "==> Recargando PM2"
pm2 startOrReload infra-docs/infra/pm2/ecosystem.config.cjs --update-env
pm2 save

echo "==> Verificando salud"
for i in 1 2 3 4 5 6 7 8 9 10; do
  if curl -fsS "$HEALTH_URL" >/dev/null; then
    echo "OK: $HEALTH_URL responde."
    echo "Despliegue completado. Revisa pm2 status y los logs."
    exit 0
  fi
  sleep 2
done

echo "ERROR: la API no respondió en $HEALTH_URL después de 20 s." >&2
echo "Revisa pm2 logs prj14-falconsync-api y projects/backend/logs/error.log." >&2
exit 1
