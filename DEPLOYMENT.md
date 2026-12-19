# MachoBeast 2.0 — Production Deployment Guide

This repository supports both **local/self-hosted Docker production** (`compose.prod.yaml`) and **managed cloud deployment** (MongoDB Atlas + Render + Vercel).

---

## 1. Self-Hosted / Local Docker Production (`compose.prod.yaml`)

- **Start**: Run `START-MACHOBEAST-PROD.bat` (or `Start-MachoBeast-Prod.ps1`).
- **Architecture**:
  - `frontend` (`nginx:1.27-alpine` on `http://localhost:4173`): serves the compiled Vite production bundle (`dist/`), applies security & `X-Robots-Tag` headers, caches `/assets/` immutably, and reverse-proxies `/api/` to `backend:5000`.
  - `backend` (`node:22-bookworm-slim`, `NODE_ENV=production`, non-root `node` user): enforces strict production checks, `TRUST_PROXY_HOPS=1`, `ENABLE_LIVE_ORDERS=true`, and runs the background pending-order reconciliation worker (`ENABLE_RECONCILE_WORKER=true`).
  - `mongo` (`mongo:7`, replica set `rs0` with persistent volume `mongo-prod-data`).
- **Credentials**: Generated into gitignored `.env.prod-run` (`PROD_JWT_SECRET`, `PROD_MONITORING_TOKEN`, `PROD_ADMIN_PASSWORD` for `admin@machobeast.com`).
- **Stop** (preserves DB volume): `STOP-MACHOBEAST-PROD.bat`.

---

## 2. Cloud Production Deployment (MongoDB Atlas + Render + Vercel)

### Step A — Database (MongoDB Atlas)
1. Create an Atlas M0+ cluster (replica set enabled by default, required for checkout transactions).
2. Create a database user with readWrite access to your production database (e.g. `machobeast_prod`) and configure IP access for Render.
3. Save the `mongodb+srv://...` connection string as `MONGODB_URI`.

### Step B — Backend API (Render via `render.yaml`)
1. Connect this Git repository in Render using Blueprint (`render.yaml`).
2. Configure secret environment variables in Render Dashboard:
   - `MONGODB_URI`: your Atlas connection string
   - `SERVER_URL`: `https://<your-render-service>.onrender.com`
   - `CLIENT_URL`: `https://<your-vercel-domain>`
   - `JWT_SECRET`: random 48+ char hex string
   - `MONITORING_TOKEN`: random 32+ char hex string
   - `TRUST_PROXY_HOPS`: `1`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - Email OTP (`RESEND_API_KEY` or `BREVO_API_KEY` or `SMTP_*` or `EMAIL_WEBHOOK_URL`/`SECRET`)
   - Optional OAuth (`GOOGLE_CLIENT_ID`/`SECRET`, `FACEBOOK_APP_ID`/`SECRET`)
3. Keep `ENABLE_LIVE_ORDERS="false"` until sandbox checkout, webhook (`POST /api/v1/orders/webhook` on `payment.captured`), and `/api/v1/ready` pass. Then set `ENABLE_LIVE_ORDERS="true"` and `ENABLE_RECONCILE_WORKER="true"`.

### Step C — Frontend Storefront (Vercel via `Machobeast_frontend/vercel.json`)
1. Import `Machobeast_frontend` as the root directory in Vercel (Vite preset).
2. Set build environment variables:
   - `VITE_API_URL`: `https://<your-render-service>.onrender.com/api/v1`
   - `VITE_SITE_URL`: `https://<your-vercel-domain>`
   - Optional: `VITE_SUPPORT_EMAIL`, `VITE_COMPANY_NAME`
3. Deploy and verify `vercel.json` headers (`nosniff`, `DENY`, `X-Robots-Tag` on protected routes).

### Step D — Operations & Reconciliation
- Uptime monitor: `GET /api/v1/ready` (must return `{"ready":true}`).
- Metrics monitor: `GET /api/v1/ops/metrics` with `Authorization: Bearer <MONITORING_TOKEN>`.
- Manual reconciliation CLI (in `Machobeast_backend`):
  - Read-only report: `ALLOW_READONLY_RECONCILIATION=true node src/scripts/reconcileReport.mjs`
  - Safe reconciliation + expired-order stock release: `ALLOW_RECONCILIATION=true node src/scripts/reconcileOrders.mjs`
