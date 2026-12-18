# MachoBeast release gate — 18 December 2026

Status: **hardened staging candidate; live orders must stay disabled.** The original project remains intact. This supersedes earlier launch guidance where inconsistent.

## Verified in this isolated environment

- 12 backend unit tests (pricing, authorization, private metrics, provider-capture validation and forwarding-header spoof regression).
- Real MongoDB 7 replica set: tampered price rejected, six concurrent retries one order, modified request on same key rejected, customer cancellation restores inventory once, ten simultaneous orders with three available units yield three orders and seven conflicts, no overselling.
- Anonymous admin access rejected; customer admin access rejected; public tracking redacts private fields; unsigned webhook rejected and correctly HMAC-signed non-payment event accepted. Actual payment capture still untested.
- 50 concurrent catalog requests returned all 50 seeded products. Timing in validation/release-integration.txt is a small local benchmark, not a production capacity guarantee.
- Operational metrics token protected; stale pending count visible.
- Cleanly stopped isolated MongoDB data directory copied and restored; catalog and order records recovered. This is not an Atlas backup retention or production disaster recovery test.
- Vite production bundle builds; initial main JS chunk reduced from 593.87 kB to 493.32 kB (uncompressed, minified build output), Razorpay SDK deferred until online checkout. Canonical sitemap generated for the supplied Vercel domain only; 3 verified public navigation paths, not a verified full product sitemap.
- No production customer data or real money used.

## Additional controls

Checkout attempts retain a session-scoped random key and SHA-256 fingerprint (not raw delivery address); same tab reload retries the same details. If details change after an ambiguous attempt, user must resolve the earlier attempt rather than generating new ones silently. Cross-tab/cross-device recovery is not complete. Paid provider callback retry can return the previously confirmed order. Order replay fields excluded from normal responses. Admin fulfillment uses an atomic conditional update. New local admin password must be random or operator-generated and local seed is forbidden in production. Authentication no longer trusts raw forwarded headers or leaks customer IP to an unencrypted third-party reputation service. Set correct TRUST_PROXY_HOPS after verifying ingress topology. The legacy IP reputation feature is replaced by a recommendation to configure privacy-compliant ingress/WAF controls. The metrics are bounded in-memory counters per process, not distributed monitoring.

## Priority P0: operator-only blockers (no fake credentials or claims)

- Actual staging instance and access to Vercel, Render, Atlas, Razorpay test mode, OAuth providers, mail and approved production secrets. Configure test credentials via platform secret managers, not Git.
- Perform Razorpay sandbox success/decline/timeout, late capture, repeated signed events, refund, partial refund and payment reconciliation. Existing pending orders are NOT auto-released: provider settlement/capture races need reconciliation before release. Run the read-only report below and design provider-specific reconciliation/refund worker with sandbox acceptance criteria.
- Verify supplier SKUs, inventory, product claims, genuine prices, taxes, legal seller/food labeling details, policies and customer support. No fictional policy or approval details are supplied.
- Verify checkout UI on mobile/desktop with accessibility checks; test OAuth and actual OTP email. Browser E2E still pending.
- Require production DB backup plus restore into separate staging cluster and legacy index/migration verification.
- Separate staging deployment, configure monitoring service and alerts, use test checklist and obtain owner approval. Keep ENABLE_LIVE_ORDERS=false until final gate. Never use local demo seeding on production.

## Operations

- GET /api/v1/ready checks a MongoDB ping and successful model initialization. Health responds independently.
- GET /api/v1/ops/metrics with Authorization: Bearer [MONITORING_TOKEN], random 32+ characters. Without correct token returns 404. Monitor elapsed time buckets, HTTP failures, rate limiting and stale Razorpay pending orders. Configure external uptime monitoring and notify on-call on repeated readiness failures, error rate above agreed SLO, or stale pending count > 0. Counts reset on restart and must be collected per instance.
- For read-only reconciliation report run in backend: ALLOW_READONLY_RECONCILIATION=true node src/scripts/reconcileReport.mjs with explicitly configured staging MONGODB_URI. Limited to 1000 pending orders older than 30 min; no mutations or provider calls. Review genuine provider state with operator, especially interrupted Creating status. Avoid automatically releasing stock if capture is uncertain.
- GitHub Actions validates dependencies, builds, and now contains a Docker-backed isolated release integration job. That CI workflow is configured but not executed in GitHub; local direct equivalent was executed. Docker Windows launcher is also included but not executed on Windows.
- Rollback: preserve current database snapshot, deploy previous paired frontend and backend, reconcile in-flight orders before rolling back schemas. Do not enable live orders prematurely.
- Configure VITE_SITE_URL=https://machobeast-frontend.vercel.app (or final verified production origin) at build, then submit sitemap when deployment is actually accessible. Full SEO/CWV measurements and product-specific sitemap need verified live catalog. No search ranking claim.

See PRODUCTION_READINESS.md and validation/ for details. The existing launch restriction is intentional and must not be bypassed.
