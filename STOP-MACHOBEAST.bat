@echo off
cd /d "%~dp0"
docker compose --env-file .env.local-run -f compose.local.yaml down
pause
