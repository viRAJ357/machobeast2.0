# MachoBeast 2.0

**Full-stack sports nutrition e-commerce platform · Production release candidate**

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7%2B-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Express](https://img.shields.io/badge/Express-4-111111?logo=express)](https://expressjs.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Docker](https://img.shields.io/badge/Docker-Local%20Development-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Status](https://img.shields.io/badge/Release-Staging%20Candidate-orange)](RELEASE_GATE.md)

MachoBeast combines a responsive React storefront, product discovery and variant selection, shopping cart, server-authoritative checkout, order management and an administrator dashboard. It uses a MongoDB replica set for atomic inventory reservation and order creation. This release preserves the existing application while adding launch safeguards, test automation, monitoring and a reproducible local setup.

**Existing public storefront:** [machobeast-frontend.vercel.app](https://machobeast-frontend.vercel.app/) — the public site may still be running a previous version; this repository is not evidence of a new deployment.

- [Features](#features)
- [Architecture](#architecture)
- [Checkout workflow](#checkout-workflow)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [API overview](#api-overview)
- [Verified results](#verified-results)
- [Deployment and release gates](#deployment-and-release-gates)

## Features

| Module | Capabilities | State |
| --- | --- | --- |
| Storefront | Catalog, category and brand discovery, search, variant selection, responsive layouts | Implemented |
| Cart | Interactive drag-and-drop, quantities, persistence, coupons, delivery pricing | Implemented |
| Checkout | Server-generated price quote, COD, guest/authenticated orders, idempotency, session-scoped retry protection | Integration tested |
| Online payments | Razorpay order creation, signed verification and webhook validation, captured payment checks | Implemented; sandbox/live verification pending |
| Inventory | Atomic stock reservation with MongoDB transactions, oversell prevention, cancellation stock restoration | Integration tested |
| Customer account | JWT-based sessions, OTP verification routes, location/profile, Google/Facebook OAuth integrations | Implemented; external email/OAuth testing pending |
| Administration | Product CRUD, variants, inventory updates, fulfillment states, order dashboard | Implemented; API authorization tested |
| Order tracking | Public tracking by order/AWB with private data redacted | Integration tested |
| Security | CORS allowlist, bounded request bodies, strict JWT algorithm, role checks, validation, rate limiting and production secret checks | Regression tested; independent security assessment pending |
| Observability | Request IDs, structured production logs, health/readiness checks, token-protected metrics and stale order count | Integration tested |
| Delivery engineering | Local Docker stack, Windows launcher, CI configuration and deployment descriptors | Configured; external CI and deployment pending |
| SEO | Dynamic metadata, canonical URLs, public route sitemap and protected-route indexing rules | Build verified; search indexing pending |

## Architecture

```mermaid
flowchart TB
    subgraph Client["Client layer"]
        U["Customer browser"]
        A["Administrator browser"]
        UI["React 19 + Vite<br/>Redux Toolkit · Router · Tailwind"]
        U --> UI
        A --> UI
    end
    subgraph Services["Application layer"]
        API["Express REST API<br/>Validation · CORS · Request IDs · Rate limits"]
        AUTH["Auth and RBAC"]
        CAT["Catalog and cart"]
        CHECK["Checkout and pricing"]
        ORD["Orders and fulfillment"]
        OPS["Health, readiness, private metrics"]
        API --> AUTH
        API --> CAT
        API --> CHECK
        API --> ORD
        API --> OPS
    end
    subgraph Storage["Data layer"]
        DB[("MongoDB replica set<br/>Users · Products · Carts · Orders")]
    end
    subgraph Providers["External integrations — require credentials"]
        PAY["Razorpay"]
        OAUTH["Google / Facebook"]
        MAIL["Email / OTP provider"]
    end
    UI -->|"HTTPS / JSON REST"| API
    AUTH --> DB
    CAT --> DB
    CHECK -->|"Atomic transaction"| DB
    ORD --> DB
    OPS --> DB
    AUTH -.-> OAUTH
    AUTH -.-> MAIL
    CHECK -.-> PAY
    PAY -.->|"Signed webhook"| API
```

The dashed connections are implemented integrations that still require real provider configuration and end-to-end verification. The API is the authoritative source for product prices, totals, stock and order status; the browser is not trusted for payment amounts.

## Checkout workflow

```mermaid
sequenceDiagram
    actor C as Customer
    participant F as Storefront
    participant A as Express API
    participant D as MongoDB replica set
    participant R as Razorpay (optional)
    C->>F: Review cart and delivery
    F->>A: POST /orders/quote
    A->>D: Read active product, variant, stock
    A-->>F: Authoritative price and total
    C->>F: Confirm checkout
    F->>A: Submit checkout key + reviewed total
    A->>D: Begin transaction; revalidate and reserve stock
    alt Invalid total or insufficient stock
        D-->>A: Reject transaction
        A-->>F: 409 conflict
    else Valid COD order
        A->>D: Save order and commit
        A-->>F: Order confirmed
    else Valid online order
        A->>D: Save pending order and commit
        A->>R: Create provider order
        R-->>A: Provider order details
        A-->>F: Payment initialization
        F->>R: Hosted checkout
        R-->>A: Signed webhook / verification
        A->>R: Fetch and verify captured payment
        A->>D: Conditional paid-state update
        A-->>F: Confirmed order
    end
```

A duplicate request with the same checkout key and details returns the existing order; a changed request using that key is rejected. Ambiguous payment outcomes require reconciliation, not blind retries or automatic stock release.

## Data model

```mermaid
erDiagram
    USER ||--o| CART : owns
    USER o|--o{ ORDER : places
    CART ||--o{ CART_ITEM : contains
    PRODUCT ||--o{ CART_ITEM : referenced_by
    PRODUCT ||--o{ VARIANT : offers
    ORDER ||--|{ ORDER_ITEM : snapshots
    PRODUCT ||--o{ ORDER_ITEM : sourced_from
    ORDER ||--o| PAYMENT_RESULT : records

    USER {
        ObjectId _id PK
        string email UK
        string role
        boolean isVerified
    }
    PRODUCT {
        ObjectId _id PK
        string id
        string brand
        string category
        number price
        number stockQuantity
        boolean isActive
    }
    ORDER {
        ObjectId _id PK
        string orderId UK
        string checkoutKey UK
        string orderStatus
        number totalAmount
        boolean stockReserved
        boolean isPaid
    }
    VARIANT {
        string weight
        string flavor
        number price
    }
    ORDER_ITEM {
        string productId
        number price
        number quantity
        string variant
    }
    CART {
        ObjectId user UK
    }
    CART_ITEM {
        number quantity
        string variant
    }
    PAYMENT_RESULT {
        string razorpayOrderId
        string razorpayPaymentId
        string status
    }
```

Variants, cart items, order items and payment result are embedded documents, not separate MongoDB collections. Guest orders may not have a user reference. Stock is tracked per product, not per individual variant.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, Redux Toolkit, Redux Persist, Tailwind CSS, Framer Motion, Lucide icons |
| Backend | Node.js 22+, Express 4, Mongoose 9 |
| Database | MongoDB 7+ replica set (MongoDB Atlas compatible) |
| Authentication | JWT HS256, bcrypt, Passport, OTP verification |
| Payment | Razorpay API, hosted checkout, webhooks |
| Testing | Node.js test runner, HTTP integration and concurrency tests |
| Developer workflow | GitHub Actions, Docker Compose, PowerShell / Bash scripts |
| Deployment targets | Vercel frontend, Render backend, MongoDB Atlas |

## Repository structure

```text
Machobeast-main/
├── Machobeast_frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/       # Layout, product cards, cart
│   │   ├── pages/            # Storefront, account, checkout, admin
│   │   ├── redux/            # Application state
│   │   ├── routes/           # Client navigation and access guards
│   │   ├── services/         # Axios API client
│   │   ├── data/             # Sample catalog
│   │   └── utils/            # Client pricing
│   ├── .env.example
│   └── vercel.json
├── Machobeast_backend/
│   ├── src/
│   │   ├── config/           # DB, auth, environment
│   │   ├── controllers/      # Business logic
│   │   ├── middlewares/      # Auth, validation, error handling
│   │   ├── models/           # MongoDB schemas
│   │   ├── routes/           # REST endpoints
│   │   ├── scripts/          # Seed, QA, reconciliation
│   │   └── utils/            # Pricing, checkout, metrics
│   ├── test/
│   └── .env.example
├── .github/workflows/ci.yml
├── scripts/release-ci.sh
├── validation/               # Recorded local verification
├── Dockerfile.local
├── compose.local.yaml
├── START-MACHOBEAST.bat
├── STOP-MACHOBEAST.bat
├── render.yaml
├── LOCALHOST-WINDOWS.md
├── PRODUCTION_READINESS.md
└── RELEASE_GATE.md
```

## Getting started

### Windows — one-click local launcher

Prerequisites: Docker Desktop with Linux containers and Docker Compose v2, internet for the first build, and free ports 5173 and 5000.

1. Clone the repository or extract the ZIP into a folder.
2. Start Docker Desktop and wait for the engine to become ready.
3. Double-click `START-MACHOBEAST.bat`. It creates private local credentials, builds and starts the services, and opens the storefront when readiness checks pass.
4. Use `STOP-MACHOBEAST.bat` to stop the stack without deleting database data.

| Service | Local address |
| --- | --- |
| Storefront | http://localhost:5173 |
| Backend | http://localhost:5000 |
| API health | http://localhost:5000/api/v1/health |
| Database readiness | http://localhost:5000/api/v1/ready |

The local-only administrator email is `admin@machobeast.com`. Its generated password is stored in the ignored `.env.local-run` file. Do not reuse any local credential in production. See [Windows setup and troubleshooting](LOCALHOST-WINDOWS.md).

### Manual development

Install Node.js 22+ and run a MongoDB replica set (transactions require a replica set, not a standalone instance).

Backend:

```bash
cd Machobeast_backend
npm ci
cp .env.example .env
# Set a dedicated development MONGODB_URI and strong JWT_SECRET in .env.
# Optional: set a random SEED_ADMIN_PASSWORD (16+ characters) before demo seeding.
# npm run seed     # isolated sample database ONLY
npm test
npm run dev
```

Frontend, in a separate terminal:

```bash
cd Machobeast_frontend
npm ci
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000/api/v1
npm run dev
```

Production build:

```bash
cd Machobeast_frontend
npm ci
npm run build
```

### Environment configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Dedicated environment database connection |
| `JWT_SECRET` | Unique random signing secret (32+ characters in production) |
| `CLIENT_URL`, `SERVER_URL` | Verified frontend and backend origins |
| `CORS_ORIGINS` | Additional explicit allowed origins |
| `TRUST_PROXY_HOPS` | Ingress-specific proxy topology |
| `VITE_API_URL` | Frontend API endpoint |
| `VITE_SITE_URL` | Canonical HTTPS storefront origin |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Provider credentials |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Facebook OAuth |
| Email provider variables | OTP delivery; see backend example |
| `MONITORING_TOKEN` | Private metrics bearer token |
| `ENABLE_LIVE_ORDERS` | Keep `false` until the production release gate is approved |

Never commit real credentials, local secret files, customer data or database dumps.

## API overview

Base URL: `/api/v1`.

| Method | Route | Access |
| --- | --- | --- |
| GET | `/health`, `/ready` | Public |
| GET | `/products`, `/products/categories`, `/products/:id` | Public |
| POST | `/auth/register`, `/auth/login`, `/auth/verify-otp` | Public |
| GET | `/auth/me` | Authenticated |
| POST | `/orders/quote`, `/orders/cod` | Guest or authenticated |
| POST | `/orders/razorpay-order`, `/orders/verify-payment` | Guest or authenticated |
| POST | `/orders/webhook` | Signed provider event |
| GET | `/orders/track/:orderId` | Public, redacted |
| GET | `/orders/my-orders` | Authenticated |
| PATCH | `/orders/:id/cancel` | Owner or admin |
| GET | `/orders`, `/orders/admin/stats` | Admin |
| PATCH | `/orders/:id/status`, `/products/:id/stock` | Admin |
| GET | `/ops/metrics` | Private bearer token |

## Verified results

Recorded local QA on **18 December 2026**, using isolated sample data, no production customer records or money.

| Check | Result |
| --- | --- |
| Node unit test suite | 12 / 12 passed |
| Vite production build | Passed; initial main JS chunk 493.32 kB minified (previous 593.87 kB) |
| Sample database | 50 catalog products |
| Catalog concurrency | 50 concurrent requests successful; local p50 81 ms, p95 147 ms |
| Checkout replay | Six parallel retries returned a single order |
| Oversell race | 10 requests, 3 units: 3 accepted, 7 rejected |
| Cancellation | Stock restored once |
| Authorization / security regression | Admin checks, price forgery, redacted tracking, unsigned webhook rejection passed |
| Monitoring | Protected metrics and MongoDB readiness passed |
| Isolated backup and restore | 50 products and 4 test orders recovered |

These are recorded local results, not a live uptime guarantee, production load benchmark or independent security certification. See [release integration log](validation/release-integration.txt), [unit test output](validation/backend-tests-latest.txt) and [frontend build output](validation/frontend-build-latest.txt).

```bash
# Local unit tests
cd Machobeast_backend && npm test

# From repository root: requires Docker and backend dependencies
bash scripts/release-ci.sh
```

## Deployment and release gates

```mermaid
flowchart LR
    DEV["Source commit"] --> CI["CI: tests, audits, build,<br/>isolated API checks"]
    CI --> STAGING["Deploy staging<br/>Live orders disabled"]
    STAGING --> QA["Provider sandbox + mobile UI<br/>security + backup restore"]
    QA --> GATE{"Owner approval<br/>release gate?"}
    GATE -->|No| FIX["Resolve findings"] --> CI
    GATE -->|Yes| PROD["Coordinated frontend / API release"]
    PROD --> MON["Monitoring and incident response"]
    MON -->|Incident| RB["Rollback and reconcile<br/>in-flight orders"]
```

- Vercel: configure the frontend root, `VITE_API_URL` and `VITE_SITE_URL`.
- Render: use the root `render.yaml` blueprint and configure private backend environment variables.
- Atlas: use an appropriate replica set, restricted network access, least-privilege database accounts and tested backups.
- Keep `ENABLE_LIVE_ORDERS=false` while staging, payment and business checks remain incomplete.

### Launch checklist

- [x] Local frontend build and backend unit tests
- [x] Transactional checkout, replay and stock race regression checks
- [x] Isolated clean-stop database backup and restore
- [x] Auth/RBAC and webhook validation regression checks
- [x] Private monitoring endpoint and deployment configuration
- [ ] Actual GitHub CI execution and staging deployment
- [ ] Razorpay sandbox success, failure, refund and settlement reconciliation
- [ ] OAuth and email delivery using actual provider configurations
- [ ] Independent security review and admin MFA
- [ ] Mobile/desktop browser E2E, accessibility and production performance tests
- [ ] Verified product, business, policy, tax and operational data
- [ ] Production backup restoration exercise, uptime alerts and on-call ownership
- [ ] Final founder approval and monitored rollout

See [production readiness report](PRODUCTION_READINESS.md) and [release gate](RELEASE_GATE.md) for the detailed findings, assumptions and outstanding work.

**Release status:** production release candidate; no guarantee of zero defects. The commercial launch is intentionally gated until the remaining external integration and operational checks are verified.
