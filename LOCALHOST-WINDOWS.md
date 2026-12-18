# MachoBeast — Windows localhost

Requirements: Docker Desktop with Linux containers and Docker Compose v2, internet for the first image/dependency build, free ports 5173 and 5000. No production credentials needed.

1. Extract the full ZIP, open the Machobeast-main folder.
2. Start Docker Desktop and wait for its engine to be ready.
3. Double-click START-MACHOBEAST.bat. The first build may take several minutes.
4. Your default browser opens http://localhost:5173 after frontend and API readiness checks pass.

Backend health: http://localhost:5000/api/v1/health
Backend readiness: http://localhost:5000/api/v1/ready

Local admin email: admin@machobeast.com. Its randomly generated local password is LOCAL_ADMIN_PASSWORD in .env.local-run. Keep that file private. Do not reuse credentials in production.

STOP-MACHOBEAST.bat stops services and preserves the MongoDB volume. The next start preserves the existing catalog and test orders. MongoDB is isolated in the Compose network; app ports bind only to your PC loopback. Use local sample COD orders only. Online payments, OAuth, email and production deployment are not configured. Some catalog pictures are external URLs and require internet.

Troubleshooting: run docker compose --env-file .env.local-run -f compose.local.yaml logs --tail=100 in this folder. If a port is occupied, stop the conflicting local app. Do not delete the database volume unless you intend to erase all local test data.

The underlying app and MongoDB 7 replica set were verified in an isolated Linux environment. Docker Desktop and the Windows launcher could not be executed in that environment; this package is prepared for Windows, not a claim of a verified Windows run.
