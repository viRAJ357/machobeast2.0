@echo off
cd /d "%~dp0"
docker compose --env-file .env.prod-run -f compose.prod.yaml down
